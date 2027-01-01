(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;
  const { data } = S;
  const { site } = data;

  // Contact Form -> Cloudflare Worker -> Discord Webhook
  const contactForm = document.getElementById("contact-form");
  const contactCategory = document.getElementById("contact-category");
  const contactName = document.getElementById("contact-name");
  const contactReply = document.getElementById("contact-reply");
  const contactMessage = document.getElementById("contact-message");
  const contactWebsite = document.getElementById("contact-website");
  const contactCharCount = document.getElementById("contact-char-count");
  const contactSubmit = document.getElementById("contact-submit");
  const contactStatus = document.getElementById("contact-status");
  const contactTurnstile = document.getElementById("contact-turnstile");

  if (contactForm && contactName && contactMessage && contactSubmit && contactStatus) {
    const CONTACT_DRAFT_KEY = "sonido_contact_draft_v1";
    let lastSentAt = 0;
    const turnstileSiteKey = String((site && site.turnstileSiteKey) || "").trim();
    let turnstileWidgetId = null;
    let turnstileToken = "";

    const resetTurnstile = () => {
      turnstileToken = "";
      if (turnstileWidgetId !== null && window.turnstile && typeof window.turnstile.reset === "function") {
        try {
          window.turnstile.reset(turnstileWidgetId);
        } catch {
          // Ignore reset errors
        }
      }
    };

    if (turnstileSiteKey && contactTurnstile) {
      contactTurnstile.hidden = false;
      const renderTurnstileWidget = () => {
        if (!window.turnstile || typeof window.turnstile.render !== "function" || turnstileWidgetId !== null) {
          return;
        }
        turnstileWidgetId = window.turnstile.render(contactTurnstile, {
          sitekey: turnstileSiteKey,
          action: "contact",
          theme: "dark",
          callback: (token) => {
            turnstileToken = token || "";
          },
          "expired-callback": () => {
            turnstileToken = "";
          },
          "error-callback": () => {
            turnstileToken = "";
          },
        });
      };
      if (window.turnstile) {
        renderTurnstileWidget();
      } else {
        window.__onSonidoTurnstileLoad = renderTurnstileWidget;
        const tsScript = document.createElement("script");
        tsScript.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__onSonidoTurnstileLoad";
        tsScript.async = true;
        tsScript.defer = true;
        document.head.appendChild(tsScript);
      }
    }

    const setContactStatus = (text, tone) => {
      contactStatus.textContent = text;
      contactStatus.classList.remove("is-success", "is-error");
      if (tone) contactStatus.classList.add(tone);
      contactStatus.hidden = !text;
    };

    const saveContactDraft = () => {
      try {
        const draft = {
          category: contactCategory ? contactCategory.value : "",
          name: contactName.value,
          contact: contactReply ? contactReply.value : "",
          message: contactMessage.value,
        };
        if (!draft.name && !draft.contact && !draft.message) {
          sessionStorage.removeItem(CONTACT_DRAFT_KEY);
        } else {
          sessionStorage.setItem(CONTACT_DRAFT_KEY, JSON.stringify(draft));
        }
      } catch {
        // Ignore storage restrictions
      }
    };

    try {
      const saved = JSON.parse(sessionStorage.getItem(CONTACT_DRAFT_KEY) || "null");
      if (saved && typeof saved === "object") {
        if (contactCategory && typeof saved.category === "string" && saved.category) {
          contactCategory.value = saved.category;
        }
        if (typeof saved.name === "string" && !contactName.value) contactName.value = saved.name;
        if (contactReply && typeof saved.contact === "string" && !contactReply.value) {
          contactReply.value = saved.contact;
        }
        if (typeof saved.message === "string" && saved.message.trim() && !contactMessage.value) {
          contactMessage.value = saved.message;
        }
      }
    } catch {
      // Ignore storage restrictions
    }

    const contactCatPills = contactForm.querySelectorAll("[data-contact-cat]");
    const contactCharFill = document.getElementById("contact-char-fill");
    const CATEGORY_PLACEHOLDERS = {
      "ご感想・メッセージ": "サイトや制作物のご感想など、お気軽にどうぞ",
      "制作・開発の相談": "ご相談内容・ツールや技術スタック・ご要望などをご記入ください",
      "ゲーム": "FF14・VRChat・その他ゲームのお誘いや話題など、お気軽にどうぞ",
      "その他": "メッセージを入力してください",
    };

    const CATEGORY_ACCENTS = {
      "ご感想・メッセージ": "rgba(245, 235, 210, 0.65)",
      "制作・開発の相談": "rgba(122, 167, 255, 0.72)",
      "ゲーム": "rgba(139, 233, 184, 0.72)",
      "その他": "rgba(160, 160, 173, 0.55)",
    };

    const syncCategoryUI = (val) => {
      const next = val && val in CATEGORY_PLACEHOLDERS ? val : "ご感想・メッセージ";
      if (contactCategory) contactCategory.value = next;
      contactForm.style.setProperty("--contact-cat-accent", CATEGORY_ACCENTS[next] || "rgba(245, 235, 210, 0.65)");
      contactCatPills.forEach((pill) => {
        const active = pill.getAttribute("data-contact-cat") === next;
        pill.classList.toggle("is-active", active);
        pill.setAttribute("aria-pressed", active ? "true" : "false");
      });
      contactMessage.placeholder = CATEGORY_PLACEHOLDERS[next] || "メッセージを入力してください";
    };

    const updateCharCount = () => {
      const len = contactMessage.value.length;
      if (contactCharCount) {
        contactCharCount.textContent = `${len} / 1500`;
      }
      if (contactCharFill) {
        const pct = Math.min(100, (len / 1500) * 100);
        contactCharFill.style.width = `${pct.toFixed(1)}%`;
        contactCharFill.classList.toggle("is-warn", pct >= 85 && pct < 96);
        contactCharFill.classList.toggle("is-limit", pct >= 96);
      }
    };

    const markInvalidField = (el) => {
      if (!el) return;
      el.classList.remove("is-invalid");
      void el.offsetWidth;
      el.classList.add("is-invalid");
      el.setAttribute("aria-invalid", "true");
    };

    const clearInvalidField = (el) => {
      if (!el) return;
      el.classList.remove("is-invalid");
      el.removeAttribute("aria-invalid");
    };

    syncCategoryUI(contactCategory ? contactCategory.value : "ご感想・メッセージ");
    updateCharCount();
    contactCatPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        syncCategoryUI(pill.getAttribute("data-contact-cat"));
        saveContactDraft();
      });
    });
    if (contactCategory) contactCategory.addEventListener("change", saveContactDraft);
    contactName.addEventListener("input", () => {
      if (contactName.value.trim()) clearInvalidField(contactName);
      saveContactDraft();
    });
    if (contactReply) contactReply.addEventListener("input", saveContactDraft);
    contactMessage.addEventListener("input", () => {
      if (contactMessage.value.trim()) clearInvalidField(contactMessage);
      updateCharCount();
      saveContactDraft();
    });

    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const category = contactCategory ? contactCategory.value : "ご感想・メッセージ";
      const name = contactName.value.trim();
      const contact = contactReply ? contactReply.value.trim() : "";
      const message = contactMessage.value.trim();
      const website = contactWebsite ? contactWebsite.value : "";

      if (!name || !message) {
        if (!name) markInvalidField(contactName);
        if (!message) markInvalidField(contactMessage);
        setContactStatus("お名前とメッセージを入力してください。", "is-error");
        if (!name) contactName.focus();
        else contactMessage.focus();
        return;
      }
      clearInvalidField(contactName);
      clearInvalidField(contactMessage);

      const endpoint = String(site.contactEndpoint || "").trim();
      if (!endpoint) {
        setContactStatus(
          "送信先 Worker URL が未設定です。worker/ をデプロイ後、data.js の site.contactEndpoint に設定してください。",
          "is-error"
        );
        return;
      }

      const now = Date.now();
      if (now - lastSentAt < 15000) {
        setContactStatus("連続送信を防ぐため、少し時間をおいてから再度お試しください。", "is-error");
        return;
      }

      if (turnstileSiteKey && !turnstileToken) {
        setContactStatus("ボット確認の完了を待ってから送信してください。", "is-error");
        return;
      }

      const btnSpan = contactSubmit.querySelector("span");
      contactSubmit.disabled = true;
      if (btnSpan) btnSpan.textContent = "送信中...";
      setContactStatus("", "");

      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), 15000) : null;
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category,
            name,
            contact,
            message,
            website,
            ...(turnstileSiteKey ? { turnstileToken } : {}),
          }),
          ...(controller ? { signal: controller.signal } : {}),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || !body.ok) {
          throw new Error(body.error || "送信に失敗しました。時間をおいて再度お試しください。");
        }
        lastSentAt = Date.now();
        const sentSummary = {
          category: category || "メッセージ",
          name,
          snippet: message.length > 90 ? `${message.slice(0, 90)}…` : message,
        };
        contactForm.reset();
        syncCategoryUI("ご感想・メッセージ");
        clearInvalidField(contactName);
        clearInvalidField(contactMessage);
        try {
          sessionStorage.removeItem(CONTACT_DRAFT_KEY);
        } catch {
          // Ignore storage restrictions
        }
        updateCharCount();
        setContactStatus("送信しました。ご連絡ありがとうございます。", "is-success");
        // #28 Contact Success Summary Card
        const parentCard = contactForm.parentElement;
        if (parentCard) {
          let doneCard = parentCard.querySelector(".contact-done-card");
          if (!doneCard) {
            doneCard = document.createElement("div");
            doneCard.className = "contact-done-card";
            parentCard.appendChild(doneCard);
          }
          doneCard.innerHTML = `
            <div class="contact-done-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <h3 class="contact-done-title">メッセージを送信しました</h3>
            <p class="contact-done-sub">${escapeHtml(sentSummary.name)} さん、ご連絡ありがとうございます。</p>
            <div class="contact-done-meta">
              <span class="contact-done-badge">${escapeHtml(sentSummary.category)}</span>
              <p class="contact-done-snippet">${escapeHtml(sentSummary.snippet)}</p>
            </div>
            <button type="button" class="button-secondary button-compact contact-done-again">もう 1 通送る</button>
          `;
          contactForm.hidden = true;
          doneCard.hidden = false;
          const againBtn = doneCard.querySelector(".contact-done-again");
          if (againBtn) {
            againBtn.addEventListener("click", () => {
              doneCard.hidden = true;
              contactForm.hidden = false;
              setContactStatus("", "");
              if (contactName) contactName.focus();
            });
          }
        }
        // #20 Contact Success Celebration Sparks
        if (!S.prefersReducedMotion()) {
          const rect = contactSubmit.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          for (let i = 0; i < 14; i++) {
            const spark = document.createElement("span");
            spark.className = "contact-spark";
            const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
            const dist = 36 + Math.random() * 48;
            spark.style.left = `${cx}px`;
            spark.style.top = `${cy}px`;
            spark.style.setProperty("--dx", `${(Math.cos(ang) * dist).toFixed(1)}px`);
            spark.style.setProperty("--dy", `${(Math.sin(ang) * dist - 14).toFixed(1)}px`);
            document.body.appendChild(spark);
            setTimeout(() => spark.remove(), 720);
          }
        }
      } catch (err) {
        const isTimeout = err && err.name === "AbortError";
        setContactStatus(
          isTimeout
            ? "送信がタイムアウトしました。入力中の下書きは保持されていますので、通信環境をご確認のうえ再度「送信する」を押してください。"
            : err instanceof Error && err.message
              ? err.message
              : "送信に失敗しました。時間をおいて再度お試しください。",
          "is-error"
        );
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        resetTurnstile();
        contactSubmit.disabled = false;
        if (btnSpan) btnSpan.textContent = "送信する";
      }
    });
  }
})();
