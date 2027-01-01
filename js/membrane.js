(function () {
  "use strict";

  /* --------------------------------------------------------------------------
     Membrane 50x30 Spring-Physics Mesh Canvas & GSAP Entrance
     -------------------------------------------------------------------------- */
  function initMembrane() {
    const canvas = document.getElementById("membrane-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const heroSection = canvas.closest(".membrane-hero");
    const isHero = Boolean(heroSection);
    const reducedMotion = window.SONIDO ? window.SONIDO.prefersReducedMotion() : window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const COLS = isHero ? 50 : 24;
    const ROWS = isHero ? 30 : 14;
    const SPRING = 0.025;
    const DAMPING = 0.93;
    const SPREAD = 0.18;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let vertices = [];
    let backdropCanvas = null;
    let bottomFadeGrad = null;

    function createGlowSprite(r, g, b) {
      const size = 32;
      const off = document.createElement("canvas");
      off.width = size;
      off.height = size;
      const octx = off.getContext("2d");
      if (!octx) return null;
      const half = size * 0.5;
      const grad = octx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
      grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.36)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      octx.fillStyle = grad;
      octx.fillRect(0, 0, size, size);
      return off;
    }

    const warmGlowSprite = createGlowSprite(245, 235, 210);
    const coolGlowSprite = createGlowSprite(194, 218, 255);
    const whiteGlowSprite = createGlowSprite(255, 252, 245);

    const mouse = { x: -9999, y: -9999, inside: false, pressing: false };
    const smoothMouse = { nx: 0, ny: 0 };
    const clickRipples = [];
    const starbursts = [];
    let stars = [];
    let milkyWayDust = [];
    let meteors = [];
    let nextMeteorAt = null;

    const STAR_PALETTE = [
      [255, 255, 255], // Pure white
      [245, 235, 210], // Warm ivory
      [200, 220, 255], // Blue-white (B/A-type star)
      [255, 222, 178], // Soft amber (K-type star)
      [182, 206, 255], // Distant cosmic blue
    ];

    function buildStars() {
      if (stars.length > 0) return;
      const count = isHero
        ? Math.min(260, Math.max(130, Math.round((width * height) / 5600)))
        : Math.min(90, Math.max(45, Math.round((width * height) / 14000)));
      stars = [];
      for (let i = 0; i < count; i++) {
        const depthRoll = Math.random();
        const depth = depthRoll < 0.62 ? 0.35 : depthRoll < 0.9 ? 0.7 : 1.15;
        const color = STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)];
        stars.push({
          nx: Math.random(),
          ny: Math.random(),
          r: depth < 0.5 ? 0.55 + Math.random() * 0.55 : depth < 0.9 ? 0.9 + Math.random() * 0.65 : 1.35 + Math.random() * 0.85,
          depth,
          baseAlpha: depth < 0.5 ? 0.22 + Math.random() * 0.32 : depth < 0.9 ? 0.42 + Math.random() * 0.36 : 0.65 + Math.random() * 0.3,
          twinkleSpeed: 0.7 + Math.random() * 1.9,
          twinklePhase: Math.random() * Math.PI * 2,
          driftNx: (Math.random() - 0.5) * 0.000032 * depth,
          driftNy: (Math.random() - 0.5) * 0.000032 * depth,
          sparkle: depth > 1.0 && Math.random() < 0.55,
          color,
        });
      }

      if (isHero && milkyWayDust.length === 0) {
        const dustCount = 120;
        for (let i = 0; i < dustCount; i++) {
          const along = Math.random() * 1.4 - 0.7; // -0.7 .. 0.7 along diagonal band
          const spread = (Math.random() + Math.random() + Math.random() - 1.5) * 0.16; // soft gaussian-like spread
          milkyWayDust.push({
            along,
            spread,
            r: 0.45 + Math.random() * 0.85,
            alpha: 0.08 + Math.random() * 0.22,
            warm: Math.random() < 0.35,
          });
        }
      }
    }

    function spawnMeteor(originX, originY) {
      const hasOrigin = typeof originX === "number" && typeof originY === "number";
      const fromRight = hasOrigin ? originX > width * 0.5 : Math.random() < 0.55;
      const startX = hasOrigin
        ? originX
        : fromRight
          ? width * (0.45 + Math.random() * 0.52)
          : width * (0.05 + Math.random() * 0.5);
      const startY = hasOrigin ? originY : height * (0.04 + Math.random() * 0.32);
      const angle = fromRight
        ? Math.PI * (0.72 + Math.random() * 0.14)
        : Math.PI * (0.14 + Math.random() * 0.14);
      const speed = 11 + Math.random() * 7;
      meteors.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 75 + Math.random() * 75,
        life: 0,
        maxLife: 34 + Math.random() * 20,
      });
    }

    function bakeBackdrop() {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.floor(width));
      off.height = Math.max(1, Math.floor(height));
      const bctx = off.getContext("2d");
      if (!bctx) return null;

      // 1. Deep space base gradient
      const bgGrad = bctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, "#05060b");
      bgGrad.addColorStop(0.55, "#07080e");
      bgGrad.addColorStop(1, "#08080a");
      bctx.fillStyle = bgGrad;
      bctx.fillRect(0, 0, width, height);

      // 2. Subtle cosmic nebulae
      const maxDim = Math.max(width, height);
      const nebulae = isHero
        ? [
            { x: width * 0.24, y: height * 0.3, r: maxDim * 0.52, color: "rgba(56, 78, 152, 0.175)" },
            { x: width * 0.78, y: height * 0.64, r: maxDim * 0.48, color: "rgba(74, 126, 174, 0.11)" },
            { x: width * 0.52, y: height * 0.46, r: maxDim * 0.36, color: "rgba(245, 235, 210, 0.068)" },
          ]
        : [
            { x: width * 0.25, y: height * 0.25, r: maxDim * 0.48, color: "rgba(56, 78, 152, 0.09)" },
            { x: width * 0.78, y: height * 0.72, r: maxDim * 0.45, color: "rgba(74, 126, 174, 0.06)" },
          ];

      for (let i = 0; i < nebulae.length; i++) {
        const n = nebulae[i];
        const g = bctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
        g.addColorStop(0, n.color);
        g.addColorStop(1, "rgba(8, 8, 10, 0)");
        bctx.fillStyle = g;
        bctx.fillRect(0, 0, width, height);
      }

      // 2.5 Diagonal Milky Way dust band (hero only)
      if (isHero) {
        const diag = Math.hypot(width, height);
        const bandHalf = Math.min(width, height) * 0.24;
        bctx.save();
        bctx.translate(width * 0.5, height * 0.48);
        bctx.rotate(-0.38);

        const bandGrad = bctx.createLinearGradient(0, -bandHalf, 0, bandHalf);
        bandGrad.addColorStop(0, "rgba(8, 8, 10, 0)");
        bandGrad.addColorStop(0.28, "rgba(88, 114, 184, 0.055)");
        bandGrad.addColorStop(0.5, "rgba(245, 235, 210, 0.048)");
        bandGrad.addColorStop(0.72, "rgba(88, 114, 184, 0.05)");
        bandGrad.addColorStop(1, "rgba(8, 8, 10, 0)");
        bctx.fillStyle = bandGrad;
        bctx.fillRect(-diag * 0.6, -bandHalf, diag * 1.2, bandHalf * 2);

        for (let i = 0; i < milkyWayDust.length; i++) {
          const d = milkyWayDust[i];
          const dx = d.along * diag;
          const dy = d.spread * diag;
          bctx.fillStyle = d.warm
            ? `rgba(245, 235, 210, ${d.alpha.toFixed(3)})`
            : `rgba(196, 214, 255, ${d.alpha.toFixed(3)})`;
          bctx.beginPath();
          bctx.arc(dx, dy, d.r, 0, Math.PI * 2);
          bctx.fill();
        }
        bctx.restore();
      }

      return off;
    }

    function buildGrid() {
      const rect = canvas.parentElement.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const S = window.SONIDO;
      const maxDpr = S && S.isConstrainedNetwork && S.isConstrainedNetwork() ? 1 : 1.5;
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxDist = Math.hypot(cx, cy) || 1;

      vertices = [];
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const restX = (col / (COLS - 1)) * width;
          const restY = (row / (ROWS - 1)) * height;
          const distFromCenter = Math.hypot(restX - cx, restY - cy);
          const centerFactor = Math.pow(
            1 - Math.min(1, (distFromCenter / maxDist) * 1.4),
            1.5
          );
          vertices.push({
            col,
            row,
            x: restX,
            y: restY,
            restX,
            restY,
            vx: 0,
            vy: 0,
            offsetZ: 0,
            velZ: 0,
            centerFactor,
            baseR: 130 + (245 - 130) * centerFactor,
            baseG: 130 + (235 - 130) * centerFactor,
            baseB: 140 + (210 - 140) * centerFactor,
          });
        }
      }

      buildStars();
      backdropCanvas = bakeBackdrop();

      if (isHero) {
        const fadeH = Math.min(180, height * 0.24);
        bottomFadeGrad = ctx.createLinearGradient(0, height - fadeH, 0, height);
        bottomFadeGrad.addColorStop(0, "rgba(8, 8, 10, 0)");
        bottomFadeGrad.addColorStop(1, "#08080a");
      } else {
        bottomFadeGrad = null;
      }
    }

    function stepPhysics(timeSec, dtNorm = 1) {
      const radius = mouse.pressing ? 200 : 130;
      const radiusSq = radius * radius;
      const invRadius = 1 / radius;
      const strength = mouse.pressing ? 30 : 15;
      const mouseInside = mouse.inside;
      const mx = mouse.x;
      const my = mouse.y;
      const dampingStep = dtNorm === 1 ? DAMPING : Math.pow(DAMPING, dtNorm);

      // 1. Breathing + Cursor Force + Spring + Damping
      for (let i = 0; i < vertices.length; i++) {
        const v = vertices[i];
        const breathe = Math.sin(timeSec * 0.6 + v.col * 0.15 + v.row * 0.12) * 2;
        v.velZ += (breathe - v.offsetZ) * 0.002 * dtNorm;

        if (mouseInside) {
          const dx = v.x - mx;
          const dy = v.y - my;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.000001 && distSq < radiusSq) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist * invRadius;
            const force = falloff * falloff * strength * dtNorm;
            const invDist = 1 / dist;
            v.vx += dx * invDist * force * 0.12;
            v.vy += dy * invDist * force * 0.12;
            v.velZ += force * 0.4;
          }
        }

        v.vx += (v.restX - v.x) * SPRING * dtNorm;
        v.vy += (v.restY - v.y) * SPRING * dtNorm;
        v.velZ -= v.offsetZ * SPRING * 1.5 * dtNorm;

        v.vx *= dampingStep;
        v.vy *= dampingStep;
        v.velZ *= dampingStep;

        v.x += v.vx * dtNorm;
        v.y += v.vy * dtNorm;
        v.offsetZ += v.velZ * dtNorm;
      }

      // 2. 4-Neighbor Wave Propagation
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const idx = row * COLS + col;
          const v = vertices[idx];
          let neighborDelta = 0;
          if (col > 0) neighborDelta += vertices[idx - 1].offsetZ - v.offsetZ;
          if (col < COLS - 1) neighborDelta += vertices[idx + 1].offsetZ - v.offsetZ;
          if (row > 0) neighborDelta += vertices[idx - COLS].offsetZ - v.offsetZ;
          if (row < ROWS - 1) neighborDelta += vertices[idx + COLS].offsetZ - v.offsetZ;
          v.velZ += neighborDelta * SPREAD * 0.25;
        }
      }
    }

    function drawCosmos(timeSec) {
      // Smooth normalized mouse for gentle starfield parallax
      const targetNx = mouse.inside && width > 0 ? (mouse.x / width - 0.5) * 2 : 0;
      const targetNy = mouse.inside && height > 0 ? (mouse.y / height - 0.5) * 2 : 0;
      smoothMouse.nx += (targetNx - smoothMouse.nx) * 0.05;
      smoothMouse.ny += (targetNy - smoothMouse.ny) * 0.05;

      // 1-2.5 Blit pre-baked deep-space gradient, nebulae & Milky Way dust
      if (backdropCanvas) {
        ctx.drawImage(backdropCanvas, 0, 0, width, height);
      } else {
        ctx.fillStyle = "#07080e";
        ctx.fillRect(0, 0, width, height);
      }

      // 3. Multi-layer twinkling starfield (+ #11 interactive constellation lines near cursor)
      const nearCursorStars = [];
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (!reducedMotion) {
          s.nx += s.driftNx;
          s.ny += s.driftNy;
          if (s.nx < -0.01) s.nx = 1.01;
          else if (s.nx > 1.01) s.nx = -0.01;
          if (s.ny < -0.01) s.ny = 1.01;
          else if (s.ny > 1.01) s.ny = -0.01;
        }

        const px = s.nx * width - smoothMouse.nx * 16 * s.depth;
        const py = s.ny * height - smoothMouse.ny * 12 * s.depth;
        if (isHero && mouse.inside && !reducedMotion && nearCursorStars.length < 18) {
          const dMouse = Math.hypot(px - mouse.x, py - mouse.y);
          if (dMouse < 185) {
            nearCursorStars.push({ x: px, y: py, dMouse });
          }
        }
        const twinkle = reducedMotion
          ? 0.85
          : 0.58 + 0.42 * Math.sin(timeSec * s.twinkleSpeed + s.twinklePhase);
        const alpha = Math.min(1, s.baseAlpha * twinkle);
        const [cr, cg, cb] = s.color;

        if (s.sparkle && isHero) {
          const halo = s.r * 5.2;
          const sprite = cb > cr ? coolGlowSprite : warmGlowSprite;
          if (sprite) {
            ctx.globalAlpha = alpha * 0.34;
            ctx.drawImage(sprite, px - halo, py - halo, halo * 2, halo * 2);
            ctx.globalAlpha = 1;
          }

          const arm = s.r * 3.8;
          ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 0.42).toFixed(3)})`;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(px - arm, py);
          ctx.lineTo(px + arm, py);
          ctx.moveTo(px, py - arm);
          ctx.lineTo(px, py + arm);
          ctx.stroke();
        }

        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // #11 Interactive constellation lines linking stars near cursor
      if (isHero && nearCursorStars.length > 1) {
        ctx.lineWidth = 0.65;
        let lineCount = 0;
        for (let i = 0; i < nearCursorStars.length && lineCount < 24; i++) {
          for (let j = i + 1; j < nearCursorStars.length && lineCount < 24; j++) {
            const a = nearCursorStars[i];
            const b = nearCursorStars[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist < 130) {
              const mouseFade = 1 - Math.max(a.dMouse, b.dMouse) / 185;
              const distFade = 1 - dist / 130;
              const lineAlpha = Math.min(0.28, mouseFade * distFade * 0.38);
              if (lineAlpha > 0.015) {
                ctx.strokeStyle = `rgba(218, 230, 255, ${lineAlpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
                lineCount++;
              }
            }
          }
        }
      }

      // 4. Celestial orbit rings & drifting satellites (hero only)
      if (isHero) {
        const cx = width * 0.5 - smoothMouse.nx * 8;
        const cy = height * 0.5 - smoothMouse.ny * 6;
        const minDim = Math.min(width, height);
        const orbits = [
          {
            rx: minDim * 0.44,
            ry: minDim * 0.19,
            rot: -0.24,
            speed: 0.11,
            phase: 0.6,
            stroke: "rgba(245, 235, 210, 0.065)",
            dotColor: "245, 235, 210",
            dotRadius: 2.1,
          },
          {
            rx: minDim * 0.66,
            ry: minDim * 0.28,
            rot: 0.18,
            speed: -0.075,
            phase: 3.5,
            stroke: "rgba(182, 206, 255, 0.05)",
            dotColor: "194, 218, 255",
            dotRadius: 1.7,
          },
        ];

        for (let i = 0; i < orbits.length; i++) {
          const o = orbits[i];
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(o.rot);
          ctx.strokeStyle = o.stroke;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.ellipse(0, 0, o.rx, o.ry, 0, 0, Math.PI * 2);
          ctx.stroke();

          const angle = o.phase + (reducedMotion ? 0 : timeSec * o.speed);
          const sx = Math.cos(angle) * o.rx;
          const sy = Math.sin(angle) * o.ry;

          const satSprite = i === 0 ? warmGlowSprite : coolGlowSprite;
          if (satSprite) {
            const satGlowR = o.dotRadius * 5.5;
            ctx.globalAlpha = 0.55;
            ctx.drawImage(satSprite, sx - satGlowR, sy - satGlowR, satGlowR * 2, satGlowR * 2);
            ctx.globalAlpha = 1;
          }

          ctx.fillStyle = `rgba(${o.dotColor}, 0.92)`;
          ctx.beginPath();
          ctx.arc(sx, sy, o.dotRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 5. Shooting stars (hero only)
      if (isHero && !reducedMotion) {
        if (nextMeteorAt === null) {
          nextMeteorAt = timeSec + 1.8 + Math.random() * 2.0;
        }
        if (timeSec >= nextMeteorAt) {
          spawnMeteor();
          nextMeteorAt = timeSec + 3.6 + Math.random() * 4.4;
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx;
          m.y += m.vy;
          m.life += 1;
          if (m.life >= m.maxLife) {
            meteors.splice(i, 1);
            continue;
          }
          const progress = m.life / m.maxLife;
          const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
          const speedLen = Math.hypot(m.vx, m.vy) || 1;
          const tailX = m.x - (m.vx / speedLen) * m.length;
          const tailY = m.y - (m.vy / speedLen) * m.length;

          const mg = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
          mg.addColorStop(0, `rgba(255, 250, 240, ${(0.88 * fade).toFixed(3)})`);
          mg.addColorStop(0.35, `rgba(200, 222, 255, ${(0.38 * fade).toFixed(3)})`);
          mg.addColorStop(1, "rgba(200, 222, 255, 0)");

          ctx.strokeStyle = mg;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 252, 244, ${(0.95 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function drawMesh(timeSec = 0) {
      drawCosmos(timeSec);

      // Horizontal & vertical spacetime mesh lines
      ctx.strokeStyle = "rgba(210, 224, 255, 0.022)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();

      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const v = vertices[row * COLS + col];
          const sx = v.x;
          const sy = v.y - v.offsetZ * 0.3;
          if (col === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
      }

      for (let col = 0; col < COLS; col++) {
        for (let row = 0; row < ROWS; row++) {
          const v = vertices[row * COLS + col];
          const sx = v.x;
          const sy = v.y - v.offsetZ * 0.3;
          if (row === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
      }
      ctx.stroke();

      // Vertices & Glow
      const cx = width * 0.5;
      const cy = height * 0.5;
      const invZoneW = 1 / (width * 0.35 || 1);
      const invZoneH = 1 / (height * 0.35 || 1);
      const dimCenter = isHero && mouse.inside;

      for (let i = 0; i < vertices.length; i++) {
        const v = vertices[i];
        const sx = v.x;
        const sy = v.y - v.offsetZ * 0.3;
        const disp =
          Math.abs(v.x - v.restX) + Math.abs(v.y - v.restY) + Math.abs(v.offsetZ);

        const cf = v.centerFactor;
        let r = v.baseR;
        let g = v.baseG;
        let b = v.baseB;

        if (disp > 3) {
          const activeBlend = Math.min(1, (disp - 3) / 18);
          r += (255 - r) * activeBlend;
          g += (252 - g) * activeBlend;
          b += (245 - b) * activeBlend;
        }

        const size = 1 + cf + (disp > 0.5 ? disp * 0.05 : 0);
        const baseAlpha = 0.06 + cf * 0.18;
        const activeAlpha = disp > 0.5 ? Math.min(0.9, disp * 0.05) : 0;
        let alpha = baseAlpha > activeAlpha ? baseAlpha : activeAlpha;

        // Content zone dimming when cursor is inside hero
        if (dimCenter) {
          const ex = (v.restX - cx) * invZoneW;
          const ey = (v.restY - cy) * invZoneH;
          const ellipseDist = ex * ex + ey * ey;
          if (ellipseDist < 1) {
            alpha *= 1 - (1 - ellipseDist) * 0.7;
          }
        }

        if (disp > 1.5 || cf > 0.4) {
          const glowSprite = disp > 5 ? whiteGlowSprite : warmGlowSprite;
          if (glowSprite) {
            const glowRadius = size + 6;
            const glowAlpha = Math.min(0.24, alpha * 0.28);
            ctx.globalAlpha = glowAlpha;
            ctx.drawImage(
              glowSprite,
              sx - glowRadius,
              sy - glowRadius,
              glowRadius * 2,
              glowRadius * 2
            );
            ctx.globalAlpha = 1;
          }
        }

        ctx.fillStyle = `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${alpha.toFixed(3)})`;
        if (size > 1.7 || disp > 1.2) {
          ctx.beginPath();
          ctx.arc(sx, sy, size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(sx - size, sy - size, size * 2, size * 2);
        }
      }

      // #27 Click Impulse Ripple Rings
      for (let i = clickRipples.length - 1; i >= 0; i--) {
        const rp = clickRipples[i];
        rp.radius += 5.5;
        rp.alpha *= 0.945;
        if (rp.alpha < 0.01 || rp.radius > 340) {
          clickRipples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(245, 235, 210, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // #11 Click Stardust Particles
      for (let i = starbursts.length - 1; i >= 0; i--) {
        const p = starbursts[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.965;
        p.vy *= 0.965;
        p.alpha *= 0.955;
        if (p.alpha < 0.015) {
          starbursts.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(${p.color[0]}, ${p.color[1]}, ${p.color[2]}, ${p.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Seamless bottom fade into page obsidian background
      if (isHero && bottomFadeGrad) {
        const fadeH = Math.min(180, height * 0.24);
        ctx.fillStyle = bottomFadeGrad;
        ctx.fillRect(0, height - fadeH, width, fadeH);
      }
    }

    function measureHeroBounds() {
      if (!isHero) return null;
      const r = heroSection.getBoundingClientRect();
      return {
        docLeft: r.left + window.scrollX,
        docTop: r.top + window.scrollY,
        width: r.width,
        height: r.height,
      };
    }

    let heroBounds = measureHeroBounds();
    let heroTransformDirty = false;
    let applyHeroContentTransform = null;

    buildGrid();
    let resizeTimer = null;
    window.addEventListener(
      "resize",
      () => {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          resizeTimer = null;
          if (isHero) heroBounds = measureHeroBounds();
          buildGrid();
          if (reducedMotion) drawMesh(0);
        }, 120);
      },
      { passive: true }
    );

    if (isHero) {
      const heroContent = heroSection.querySelector(".membrane-content");
      const heroParallax = { x: 0, y: 0 };
      let heroScrollRatio = 0;

      applyHeroContentTransform = function applyTransform() {
        heroTransformDirty = false;
        if (!heroContent || reducedMotion) return;
        const scale = 1 - heroScrollRatio * 0.06;
        const tx = heroParallax.x;
        const ty = heroParallax.y - heroScrollRatio * 28;
        heroContent.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        heroContent.style.opacity = String(Math.max(0.18, 1 - heroScrollRatio * 0.82).toFixed(3));
      };

      // #21 Scroll-linked Depth Fade Transition
      let scrollDepthRaf = false;
      const updateHeroScrollDepth = () => {
        scrollDepthRaf = false;
        if (!heroContent || reducedMotion) return;
        const h = Math.max((heroBounds && heroBounds.height) || window.innerHeight, 1);
        heroScrollRatio = Math.min(1, Math.max(0, window.scrollY / (h * 0.78)));
        applyHeroContentTransform();
      };
      updateHeroScrollDepth();
      window.addEventListener(
        "scroll",
        () => {
          if (scrollDepthRaf) return;
          scrollDepthRaf = true;
          requestAnimationFrame(updateHeroScrollDepth);
        },
        { passive: true }
      );

      heroSection.addEventListener(
        "mousemove",
        (e) => {
          const bounds = heroBounds || measureHeroBounds();
          mouse.x = e.clientX + window.scrollX - bounds.docLeft;
          mouse.y = e.clientY + window.scrollY - bounds.docTop;
          mouse.inside = true;
          // #14 Subtle Hero Content Parallax (batched to rAF)
          if (heroContent && !reducedMotion) {
            const nx = (mouse.x / Math.max(bounds.width, 1) - 0.5) * 2;
            const ny = (mouse.y / Math.max(bounds.height, 1) - 0.5) * 2;
            heroParallax.x = -nx * 4;
            heroParallax.y = -ny * 3;
            heroTransformDirty = true;
          }
        },
        { passive: true }
      );
      heroSection.addEventListener("mouseleave", () => {
        mouse.inside = false;
        mouse.pressing = false;
        mouse.x = -9999;
        mouse.y = -9999;
        heroParallax.x = 0;
        heroParallax.y = 0;
        heroTransformDirty = true;
      });
      heroSection.addEventListener("mousedown", (e) => {
        mouse.pressing = true;
        const rect = heroSection.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;
        clickRipples.push({
          x: clickX,
          y: clickY,
          radius: 14,
          alpha: 0.34,
        });
        if (clickRipples.length > 5) clickRipples.shift();
        if (!reducedMotion) {
          for (let i = 0; i < 12; i++) {
            const ang = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.4;
            const spd = 1.2 + Math.random() * 2.4;
            starbursts.push({
              x: clickX,
              y: clickY,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              r: 0.9 + Math.random() * 1.1,
              alpha: 0.78,
              color: STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)],
            });
          }
          if (starbursts.length > 48) starbursts.splice(0, starbursts.length - 48);
        }
      });
      // #20 Double-click Meteor + Gravity Ripple Trigger
      heroSection.addEventListener("dblclick", (e) => {
        if (reducedMotion) return;
        const rect = heroSection.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;
        clickRipples.push({
          x: clickX,
          y: clickY,
          radius: 22,
          alpha: 0.48,
        });
        if (clickRipples.length > 6) clickRipples.shift();
        spawnMeteor(clickX, clickY);
      });
      window.addEventListener("mouseup", () => {
        mouse.pressing = false;
      });
    }

    window.addEventListener("sonido:ripple", (e) => {
      if (reducedMotion || !width || !height) return;
      const rx = typeof e?.detail?.x === "number" ? e.detail.x : width * 0.5;
      const ry = typeof e?.detail?.y === "number" ? e.detail.y : height * 0.32;
      clickRipples.push({
        x: rx,
        y: ry,
        radius: 18,
        alpha: 0.28,
      });
      if (clickRipples.length > 6) clickRipples.shift();
    });

    // Entrance animations (GSAP if loaded, graceful immediate fallback otherwise)
    if (!reducedMotion && window.gsap) {
      window.gsap.fromTo(
        canvas,
        { opacity: 0 },
        { opacity: 1, duration: 2, ease: "power2.inOut" }
      );
      const reveals = document.querySelectorAll("[data-reveal]:not([hidden])");
      if (reveals.length > 0) {
        window.gsap.fromTo(
          reveals,
          { opacity: 0, y: 30, scale: 0.94, filter: "blur(6px)" },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            filter: "blur(0px)",
            duration: 1,
            ease: "power4.out",
            stagger: 0.13,
            delay: 0.35,
          }
        );
      }
    }

    if (reducedMotion) {
      drawMesh(0);
      return;
    }

    let rafId = null;
    let isCanvasVisible = true;
    let isSubpageScrolling = false;
    let scrollPauseTimer = null;
    let lastFrameTime = 0;
    const minFrameInterval = isHero ? 0 : 40; // ~25fps on ambient subpages

    function shouldRunLoop() {
      if (!isCanvasVisible || document.hidden) return false;
      if (!isHero && (isSubpageScrolling || document.body.dataset.carousel3dActive === "1")) {
        return false;
      }
      return true;
    }

    function loop(now) {
      if (!shouldRunLoop()) {
        rafId = null;
        return;
      }
      if (minFrameInterval === 0 || now - lastFrameTime >= minFrameInterval) {
        const dtMs = lastFrameTime > 0 ? now - lastFrameTime : 16.6667;
        const dtNorm = Math.min(2.2, Math.max(0.35, dtMs / 16.6667));
        lastFrameTime = now;
        const timeSec = now * 0.001;
        if (heroTransformDirty && applyHeroContentTransform) {
          applyHeroContentTransform();
        }
        stepPhysics(timeSec, isHero ? dtNorm : 1);
        drawMesh(timeSec);
      }
      rafId = requestAnimationFrame(loop);
    }

    function startLoop() {
      if (rafId === null && shouldRunLoop()) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    if (!isHero) {
      // Draw initial ambient frame once immediately, then pause during active scrolling or 3D carousel
      drawMesh(0);
      window.addEventListener(
        "scroll",
        () => {
          isSubpageScrolling = true;
          stopLoop();
          if (scrollPauseTimer) clearTimeout(scrollPauseTimer);
          scrollPauseTimer = setTimeout(() => {
            scrollPauseTimer = null;
            isSubpageScrolling = false;
            startLoop();
          }, 160);
        },
        { passive: true }
      );
      window.addEventListener("sonido:bg-pause-sync", () => {
        if (shouldRunLoop()) startLoop();
        else stopLoop();
      });
    }

    if (isHero && typeof IntersectionObserver !== "undefined") {
      const visibilityObserver = new IntersectionObserver(
        (entries) => {
          isCanvasVisible = Boolean(entries[0] && entries[0].isIntersecting);
          if (isCanvasVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.01 }
      );
      visibilityObserver.observe(heroSection);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    });

    startLoop();
  }


  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMembrane);
  } else {
    initMembrane();
  }
})();
