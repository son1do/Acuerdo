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

  if (contactForm && contactName && contactMessage && contactSubmit && contactStatus) {
    const CONTACT_DRAFT_KEY = "sonido_contact_draft_v1";
    let lastSentAt = 0;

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
      "その他": "メッセージを入力してください",
    };

    const syncCategoryUI = (val) => {
      const next = val && val in CATEGORY_PLACEHOLDERS ? val : "ご感想・メッセージ";
      if (contactCategory) contactCategory.value = next;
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

      const btnSpan = contactSubmit.querySelector("span");
      contactSubmit.disabled = true;
      if (btnSpan) btnSpan.textContent = "送信中...";
      setContactStatus("", "");

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category, name, contact, message, website }),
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
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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
        setContactStatus(
          err instanceof Error && err.message
            ? err.message
            : "送信に失敗しました。時間をおいて再度お試しください。",
          "is-error"
        );
      } finally {
        contactSubmit.disabled = false;
        if (btnSpan) btnSpan.textContent = "送信する";
      }
    });
  }

  /* --------------------------------------------------------------------------
     Orbital Rhythm Mini Game (Contact Page)
     -------------------------------------------------------------------------- */
  function initOrbitalGame() {
    const canvas = document.getElementById("orbital-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scoreEl = document.getElementById("orbital-score");
    const comboEl = document.getElementById("orbital-combo");
    const bestEl = document.getElementById("orbital-best");
    const livesEl = document.getElementById("orbital-lives");
    const actionBtn = document.getElementById("orbital-action-btn");
    const feedbackEl = document.getElementById("orbital-feedback");
    const soundBtn = document.getElementById("orbital-sound-toggle");
    const modeButtons = Array.from(document.querySelectorAll("[data-orbital-mode]"));

    const DIFFICULTIES = {
      normal: {
        bestKey: "sonido_orbital_best_v1",
        baseSpeed: 1.65,
        speedStep: 0.11,
        maxSpeed: 4.2,
        baseArc: 0.42,
        minArc: 0.24,
        arcStep: 0.009,
        scoreMult: 1,
      },
      hard: {
        bestKey: "sonido_orbital_best_hard_v1",
        baseSpeed: 2.35,
        speedStep: 0.14,
        maxSpeed: 5.4,
        baseArc: 0.3,
        minArc: 0.16,
        arcStep: 0.008,
        scoreMult: 1.5,
      },
    };
    const MAX_LIVES = 3;
    const SCALE_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51];

    let difficulty = "normal";
    let width = 360;
    let height = 360;
    let dpr = 1;
    let state = "idle"; // "idle" | "playing" | "gameover"
    let score = 0;
    let combo = 0;
    let lives = MAX_LIVES;
    let best = 0;

    function loadBest() {
      try {
        best = Number(localStorage.getItem(DIFFICULTIES[difficulty].bestKey) || 0) || 0;
      } catch {
        best = 0;
      }
    }
    loadBest();

    function getRank(s) {
      if (s >= 2000) return "S";
      if (s >= 1000) return "A";
      if (s >= 400) return "B";
      return "C";
    }

    let angle = -Math.PI / 2;
    let direction = 1;
    let speed = 1.65; // rad/sec
    let targetAngle = Math.PI * 0.25;
    let targetHalf = 0.42;
    let flashText = "";
    let flashColor = "#f5ebd2";
    let flashAlpha = 0;
    let missFlash = 0;
    let muted = false;
    let audioCtx = null;

    const trail = [];
    const ripples = [];
    const shockwaves = [];
    const sparks = [];
    const bgStars = Array.from({ length: 42 }, () => ({
      nx: Math.random(),
      ny: Math.random(),
      r: 0.5 + Math.random() * 1.1,
      a: 0.15 + Math.random() * 0.45,
      p: Math.random() * Math.PI * 2,
    }));

    function ensureAudio() {
      if (muted) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    function playTone(kind, currentCombo) {
      const ac = ensureAudio();
      if (!ac) return;
      const now = ac.currentTime;

      if (kind === "miss") {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.22);
        return;
      }

      const freq = SCALE_NOTES[(Math.max(0, currentCombo - 1)) % SCALE_NOTES.length];
      const freqs = kind === "perfect" ? [freq, freq * 1.5] : [freq];
      freqs.forEach((f, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now);
        const peak = idx === 0 ? 0.11 : 0.045;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      });
    }

    function updateHud() {
      if (scoreEl) scoreEl.textContent = String(score);
      if (comboEl) comboEl.textContent = String(combo);
      if (bestEl) bestEl.textContent = String(best);
      if (livesEl) {
        livesEl.innerHTML = Array.from({ length: MAX_LIVES }, (_, i) => {
          const lost = i >= lives;
          return `<span class="orbital-life-dot${lost ? " is-lost" : ""}" aria-hidden="true"></span>`;
        }).join("");
      }
      if (actionBtn) {
        if (state === "playing") {
          actionBtn.textContent = "リセット";
        } else if (state === "gameover") {
          actionBtn.textContent = "もう一回プレイ";
        } else {
          actionBtn.textContent = "ゲームを始める";
        }
      }
    }

    function normalizeAngleDiff(a, b) {
      let diff = (a - b) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return Math.abs(diff);
    }

    function pickNextTarget() {
      const cfg = DIFFICULTIES[difficulty];
      const offset = (Math.PI * 0.55 + Math.random() * Math.PI * 0.85) * direction;
      targetAngle = (angle + offset + Math.PI * 4) % (Math.PI * 2);
      targetHalf = Math.max(cfg.minArc, cfg.baseArc - combo * cfg.arcStep);
    }

    function spawnHitEffects(cx, cy, radius, colorRgb, count, isPerfect = false) {
      const sx = cx + Math.cos(angle) * radius;
      const sy = cy + Math.sin(angle) * radius;
      ripples.push({ x: sx, y: sy, r: 8, alpha: 0.65, color: colorRgb });
      shockwaves.push({
        x: cx,
        y: cy,
        r: radius,
        speed: isPerfect ? 2.5 : 1.9,
        alpha: isPerfect ? 0.58 : 0.34,
        lineWidth: isPerfect ? 2.6 : 1.7,
        color: colorRgb,
      });
      if (isPerfect) {
        shockwaves.push({
          x: cx,
          y: cy,
          r: radius * 0.94,
          speed: 1.55,
          alpha: 0.34,
          lineWidth: 1.4,
          color: "255, 250, 240",
        });
      }
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 2.6;
        sparks.push({
          x: sx,
          y: sy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.0 + Math.random() * 1.4,
          alpha: 0.9,
          color: colorRgb,
        });
      }
    }

    function startGame() {
      const cfg = DIFFICULTIES[difficulty];
      state = "playing";
      score = 0;
      combo = 0;
      lives = MAX_LIVES;
      speed = cfg.baseSpeed;
      direction = 1;
      angle = -Math.PI / 2;
      trail.length = 0;
      pickNextTarget();
      flashText = difficulty === "hard" ? "HARD START" : "START";
      flashColor = "#f5ebd2";
      flashAlpha = 0.9;
      if (feedbackEl) feedbackEl.textContent = "光る弧に合わせてクリック / Space";
      updateHud();
    }

    function handleTrigger() {
      if (state !== "playing") {
        startGame();
        return;
      }

      const cfg = DIFFICULTIES[difficulty];
      const cx = width * 0.5;
      const cy = height * 0.5;
      const radius = Math.min(width, height) * 0.34;
      const diff = normalizeAngleDiff(angle, targetAngle);

      if (diff <= targetHalf) {
        const isPerfect = diff <= targetHalf * 0.44;
        combo += 1;
        const mult = (1 + Math.min(4, Math.floor(combo / 5) * 0.5)) * cfg.scoreMult;
        const pts = Math.round((isPerfect ? 100 : 50) * mult);
        score += pts;
        if (score > best) {
          best = score;
          try {
            localStorage.setItem(cfg.bestKey, String(best));
          } catch {
            // Ignore storage errors
          }
        }
        direction *= -1;
        speed = Math.min(cfg.maxSpeed, cfg.baseSpeed + combo * cfg.speedStep);
        spawnHitEffects(
          cx,
          cy,
          radius,
          isPerfect ? "245, 235, 210" : "186, 214, 255",
          isPerfect ? 14 : 8,
          isPerfect
        );
        playTone(isPerfect ? "perfect" : "good", combo);
        flashText = isPerfect ? `PERFECT +${pts}` : `GOOD +${pts}`;
        flashColor = isPerfect ? "#f5ebd2" : "#bad6ff";
        flashAlpha = 1;
        if (feedbackEl) {
          feedbackEl.textContent = isPerfect ? "Nice timing!" : "Good!";
        }
        pickNextTarget();
      } else {
        combo = 0;
        lives -= 1;
        missFlash = 0.32;
        shockwaves.push({
          x: cx,
          y: cy,
          r: radius,
          speed: 1.35,
          alpha: 0.42,
          lineWidth: 2.0,
          color: "244, 140, 140",
        });
        playTone("miss", 0);
        if (lives <= 0) {
          state = "gameover";
          const rank = getRank(score);
          flashText = `RANK ${rank}`;
          flashColor = "#f4a4a4";
          flashAlpha = 1;
          if (feedbackEl) feedbackEl.textContent = `Rank ${rank} · Score ${score} — Click / Space to retry`;
        } else {
          flashText = "MISS";
          flashColor = "#f4a4a4";
          flashAlpha = 1;
          if (feedbackEl) feedbackEl.textContent = `残りライフ ${lives}`;
        }
      }

      updateHud();
    }

    function resizeCanvas() {
      const rect = canvas.parentElement.getBoundingClientRect();
      const nextW = Math.max(200, Math.floor(rect.width));
      const nextH = Math.max(200, Math.floor(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextW === width && nextH === height && nextDpr === dpr && canvas.width > 0) {
        return;
      }
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeCanvas();
    let orbitalResizeTimer = null;
    window.addEventListener(
      "resize",
      () => {
        if (orbitalResizeTimer) clearTimeout(orbitalResizeTimer);
        orbitalResizeTimer = setTimeout(() => {
          orbitalResizeTimer = null;
          resizeCanvas();
        }, 120);
      },
      { passive: true }
    );
    updateHud();

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (document.activeElement && typeof document.activeElement.blur === "function") {
        document.activeElement.blur();
      }
      handleTrigger();
    });

    if (actionBtn) {
      actionBtn.addEventListener("click", () => {
        actionBtn.blur();
        startGame();
      });
    }

    modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        btn.blur();
        const nextMode = btn.getAttribute("data-orbital-mode");
        if (!nextMode || !DIFFICULTIES[nextMode] || nextMode === difficulty) return;
        difficulty = nextMode;
        modeButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        });
        loadBest();
        state = "idle";
        score = 0;
        combo = 0;
        lives = MAX_LIVES;
        targetHalf = DIFFICULTIES[difficulty].baseArc;
        if (feedbackEl) {
          feedbackEl.textContent =
            difficulty === "hard" ? "Hard mode (1.5x) — Click / Space" : "Click / Space to start";
        }
        updateHud();
      });
    });

    if (soundBtn) {
      soundBtn.addEventListener("click", () => {
        soundBtn.blur();
        muted = !muted;
        soundBtn.classList.toggle("is-muted", muted);
        soundBtn.setAttribute("aria-pressed", muted ? "true" : "false");
        soundBtn.setAttribute("aria-label", muted ? "サウンドをオン" : "サウンドをミュート");
        soundBtn.innerHTML = muted
          ? `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
          : `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
      });
    }

    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      if (S.isModalOpen && S.isModalOpen()) return;
      const isSpace = e.code === "Space" || e.key === " ";
      const isEnterRetry = e.code === "Enter" && state !== "playing";
      if (!isSpace && !isEnterRetry) return;
      const activeEl = document.activeElement;
      const tag = activeEl ? activeEl.tagName : "";
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (activeEl && activeEl.isContentEditable) ||
        (activeEl && activeEl.closest && activeEl.closest("#contact-form"))
      ) {
        return;
      }
      e.preventDefault();
      handleTrigger();
    });

    let lastTime = performance.now();
    let rafId = null;
    let isGameVisible = true;

    function startOrbitalLoop() {
      if (rafId === null && isGameVisible && !document.hidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    }

    function stopOrbitalLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    if (typeof IntersectionObserver !== "undefined") {
      const gameObserver = new IntersectionObserver(
        (entries) => {
          isGameVisible = Boolean(entries[0] && entries[0].isIntersecting);
          if (isGameVisible) startOrbitalLoop();
          else stopOrbitalLoop();
        },
        { threshold: 0.01 }
      );
      gameObserver.observe(canvas);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopOrbitalLoop();
      else startOrbitalLoop();
    });

    function frame(now) {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      const tSec = now * 0.001;

      if (state === "playing") {
        angle += speed * direction * dt;
      } else {
        angle += 0.55 * dt;
      }

      const cx = width * 0.5;
      const cy = height * 0.5;
      const radius = Math.min(width, height) * 0.34;
      const satX = cx + Math.cos(angle) * radius;
      const satY = cy + Math.sin(angle) * radius;

      trail.push({ x: satX, y: satY });
      if (trail.length > 16) trail.shift();

      ctx.clearRect(0, 0, width, height);

      // Subtle background stars (+ #26 combo-reactive pulse)
      const auraStrength = state === "playing" && combo >= 5 ? Math.min(1, (combo - 4) / 10) : 0;
      const starPulseRate = 1.4 + auraStrength * 3.0;
      for (let i = 0; i < bgStars.length; i++) {
        const s = bgStars[i];
        const a = Math.min(
          0.95,
          (s.a + auraStrength * 0.14) * (0.65 + 0.35 * Math.sin(tSec * starPulseRate + s.p))
        );
        ctx.fillStyle = auraStrength > 0.35
          ? `rgba(245, 235, 210, ${a.toFixed(3)})`
          : `rgba(220, 232, 255, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.nx * width, s.ny * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // #26 Combo Aura Glow
      if (auraStrength > 0.01) {
        const pulse = 0.85 + 0.15 * Math.sin(tSec * 4.5);
        const auraR = radius * (1.28 + auraStrength * 0.18);
        const ag = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, auraR);
        ag.addColorStop(0, `rgba(245, 235, 210, ${(0.09 * auraStrength * pulse).toFixed(3)})`);
        ag.addColorStop(0.65, `rgba(182, 206, 255, ${(0.045 * auraStrength * pulse).toFixed(3)})`);
        ag.addColorStop(1, "rgba(8, 8, 10, 0)");
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Miss red flash
      if (missFlash > 0.005) {
        ctx.fillStyle = `rgba(244, 120, 120, ${missFlash.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        missFlash *= 0.88;
      }

      // Inner decorative orbit
      ctx.strokeStyle = auraStrength > 0.01
        ? `rgba(245, 235, 210, ${(0.08 + auraStrength * 0.12).toFixed(3)})`
        : "rgba(182, 206, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2);
      ctx.stroke();

      // Main orbit track
      ctx.strokeStyle = auraStrength > 0.01
        ? `rgba(245, 235, 210, ${(0.16 + auraStrength * 0.22).toFixed(3)})`
        : "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Target arc (warm ivory glow)
      if (state === "playing" || state === "idle") {
        ctx.save();
        ctx.strokeStyle = "rgba(245, 235, 210, 0.25)";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, radius, targetAngle - targetHalf, targetAngle + targetHalf);
        ctx.stroke();

        ctx.strokeStyle = "#f5ebd2";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, targetAngle - targetHalf, targetAngle + targetHalf);
        ctx.stroke();

        // Perfect core marker
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          radius,
          targetAngle - targetHalf * 0.35,
          targetAngle + targetHalf * 0.35
        );
        ctx.stroke();
        ctx.restore();
      }

      // Satellite trail
      for (let i = 0; i < trail.length - 1; i++) {
        const p = trail[i];
        const ratio = (i + 1) / trail.length;
        ctx.fillStyle = `rgba(245, 235, 210, ${(ratio * 0.35).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5 + ratio * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Satellite glow & core
      const sg = ctx.createRadialGradient(satX, satY, 0, satX, satY, 18);
      sg.addColorStop(0, "rgba(245, 235, 210, 0.7)");
      sg.addColorStop(1, "rgba(245, 235, 210, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(satX, satY, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(satX, satY, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Orbit ring shockwaves (#23)
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += sw.speed;
        sw.alpha *= 0.91;
        sw.lineWidth *= 0.97;
        if (sw.alpha < 0.015) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${sw.color}, ${sw.alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.6, sw.lineWidth);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Hit ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 2.6;
        rp.alpha *= 0.92;
        if (rp.alpha < 0.02) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Hit sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.alpha *= 0.93;
        if (sp.alpha < 0.02) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(${sp.color}, ${sp.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Center core label
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (state === "idle") {
        ctx.fillStyle = "rgba(245, 235, 210, 0.88)";
        ctx.font = '500 14px "Geist", "Noto Sans JP", sans-serif';
        ctx.fillText("TAP OR SPACE", cx, cy - 6);
        ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
        ctx.font = '400 11px "Geist", "Noto Sans JP", sans-serif';
        ctx.fillText("TO PLAY", cx, cy + 12);
      } else if (state === "gameover") {
        ctx.fillStyle = "#f4a4a4";
        ctx.font = '600 13px "Geist", sans-serif';
        ctx.fillText("GAME OVER", cx, cy - 16);
        ctx.fillStyle = "#f5ebd2";
        ctx.font = '600 18px "Playfair Display", serif';
        ctx.fillText(`RANK ${getRank(score)}`, cx, cy + 4);
        ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
        ctx.font = '400 11px "Geist", sans-serif';
        ctx.fillText(`SCORE ${score}`, cx, cy + 22);
      } else if (flashAlpha > 0.04) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, flashAlpha);
        ctx.fillStyle = flashColor;
        ctx.font = '600 13px "Geist", sans-serif';
        ctx.fillText(flashText, cx, cy);
        ctx.restore();
        flashAlpha *= 0.94;
      } else if (combo > 0) {
        ctx.fillStyle = "rgba(245, 235, 210, 0.72)";
        ctx.font = '500 18px "Playfair Display", serif';
        ctx.fillText(`${combo}x`, cx, cy);
      }

      if (!isGameVisible || document.hidden) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(frame);
    }

    startOrbitalLoop();
  }


  initOrbitalGame();
})();
