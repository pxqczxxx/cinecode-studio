/**
 * Antigravity Studio — Cinema Transitions & Emphasis Hit Library (v2.0)
 * Deterministic 60fps Canvas2D transitions & visual-emphasis effects for
 * Dürer Woodcut / Editorial Cinema productions.
 * Zero Math.random() — 100% deterministic hash-based organic textures.
 */
(function () {
  "use strict";

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function easeOutCubic(x) { return 1 - Math.pow(1 - clamp(x, 0, 1), 3); }
  function easeOutBack(x) {
    const t = clamp(x, 0, 1);
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function easeInOutQuart(x) {
    const t = clamp(x, 0, 1);
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }
  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  /**
   * 1. Deterministic Damped Camera Micro-Shake
   * Returns { dx, dy, rot } to apply via ctx.translate/rotate on impact moments.
   */
  function cameraShakeOffset(t, triggerT, intensity, dur) {
    const dt = t - triggerT;
    const d = dur || 0.28;
    if (dt < 0 || dt > d) return { dx: 0, dy: 0, rot: 0 };
    const decay = Math.pow(1 - dt / d, 2.2);
    const amp = (intensity || 8) * decay;
    return {
      dx: Math.sin(dt * 95.0) * amp,
      dy: Math.cos(dt * 118.0) * amp * 0.75,
      rot: Math.sin(dt * 80.0) * (amp * 0.00045)
    };
  }

  /**
   * 2. Organic Woodcut Ink-Bleed Dissolve Transition
   * p in [0, 1]: 0..0.5 blooms ink across frame, 0.5..1.0 recedes to reveal next scene.
   */
  function inkBleedTransition(ctx, w, h, p, opts) {
    const t = clamp(p, 0, 1);
    if (t <= 0.001 || t >= 0.999) return;
    const o = opts || {};
    const inkColor = o.inkColor || "#181410";
    const edgeColor = o.edgeColor || "#8B2218";
    const cover = t < 0.5 ? easeInOutQuart(t * 2) : easeInOutQuart((1 - t) * 2);

    ctx.save();
    const maxR = Math.hypot(w, h) * 0.65;
    const lobes = 14;
    // Outer vermilion ink-bleed halo
    ctx.fillStyle = edgeColor;
    ctx.globalAlpha = 0.28 * cover;
    ctx.beginPath();
    for (let i = 0; i < lobes; i++) {
      const cx = (hash(i * 3.1 + 1) * 0.8 + 0.1) * w;
      const cy = (hash(i * 7.3 + 2) * 0.8 + 0.1) * h;
      const r = maxR * cover * (0.45 + 0.45 * hash(i * 11.7));
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r * 1.04, 0, Math.PI * 2);
    }
    ctx.fill();

    // Main deep woodcut ink wash
    ctx.fillStyle = inkColor;
    ctx.globalAlpha = clamp(cover * 1.15, 0, 1);
    ctx.beginPath();
    for (let i = 0; i < lobes; i++) {
      const cx = (hash(i * 3.1 + 1) * 0.8 + 0.1) * w;
      const cy = (hash(i * 7.3 + 2) * 0.8 + 0.1) * h;
      const baseR = maxR * cover * (0.42 + 0.46 * hash(i * 11.7));
      const pts = 24;
      for (let k = 0; k <= pts; k++) {
        const ang = (k / pts) * Math.PI * 2;
        const jag = 1 + 0.09 * Math.sin(ang * 5 + i * 2.1) + 0.05 * Math.cos(ang * 9 - i);
        const px = cx + Math.cos(ang) * baseR * jag;
        const py = cy + Math.sin(ang) * baseR * jag;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }

  /**
   * 3. Paper-Tear Diagonal Whip Wipe
   * Sweeps a deckle-edged parchment sheet across the stage cleanly in 0.45s.
   */
  function paperTearWipe(ctx, w, h, p, opts) {
    const t = clamp(p, 0, 1);
    if (t <= 0.001 || t >= 0.999) return;
    const o = opts || {};
    const paper = o.paper || "#F3EADB";
    const border = o.border || "#1E1A16";
    const accent = o.accent || "#9E2A22";

    const e = easeInOutQuart(t);
    const bandW = w * 0.58;
    const xLead = -bandW + (w + bandW * 2.1) * e;
    const slant = 140;

    ctx.save();
    ctx.shadowColor = "rgba(15, 10, 5, 0.45)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = -14;

    ctx.fillStyle = paper;
    ctx.beginPath();
    const steps = 36;
    // Right jagged deckle edge
    for (let i = 0; i <= steps; i++) {
      const fy = i / steps;
      const y = fy * h;
      const jag = (hash(i * 17.3) - 0.5) * 26;
      const x = xLead - fy * slant + jag;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    // Left jagged deckle edge
    for (let i = steps; i >= 0; i--) {
      const fy = i / steps;
      const y = fy * h;
      const jag = (hash(i * 23.7 + 9) - 0.5) * 24;
      const x = xLead - bandW - fy * slant + jag;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle woodcut hatching lines on the sweeping parchment
    ctx.shadowColor = "transparent";
    ctx.clip();
    ctx.strokeStyle = "rgba(30, 26, 22, 0.14)";
    ctx.lineWidth = 1.2;
    for (let y = -h; y < h * 2; y += 16) {
      ctx.beginPath();
      ctx.moveTo(xLead - bandW - 200, y);
      ctx.lineTo(xLead + 120, y - 160);
      ctx.stroke();
    }
    // Accent vermilion thread near leading edge
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xLead - 24, 0);
    ctx.lineTo(xLead - 24 - slant, h);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 4. Spotlight Focus-Crash Hit ("让重点成为重点")
   * Dims the background stage, slams in a high-contrast woodcut focal card
   * with kinetic title, subtitle, and subtle gold light sweep.
   */
  function spotlightFocusHit(ctx, stageRect, p, opts) {
    const t = clamp(p, 0, 1);
    if (t <= 0.001) return;
    const o = opts || {};
    const fadeIn = easeOutCubic(clamp(t / 0.14, 0, 1));
    const fadeOut = o.hold ? 1 : easeOutCubic(clamp((1 - t) / 0.14, 0, 1));
    const alpha = Math.min(fadeIn, fadeOut);
    if (alpha <= 0.01) return;

    const sx = stageRect.x, sy = stageRect.y, sw = stageRect.w, sh = stageRect.h;
    const cx = sx + sw * 0.5;
    const cy = sy + sh * 0.5;

    ctx.save();
    // Dim stage backdrop with radial spotlight vignette
    const grad = ctx.createRadialGradient(cx, cy, sw * 0.08, cx, cy, sw * 0.65);
    grad.addColorStop(0, `rgba(18, 14, 11, ${0.42 * alpha})`);
    grad.addColorStop(1, `rgba(12, 9, 7, ${0.78 * alpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(sx, sy, sw, sh);

    // Card entrance scale (punchy overshoot then settle)
    const scale = 0.86 + 0.14 * easeOutBack(clamp(t / 0.22, 0, 1));
    const cw = Math.min(sw * 0.82, o.cardW || 960);
    const ch = o.cardH || 270;

    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    // Drop shadow + parchment card
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = o.paper || "#F6EFE2";
    ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
    ctx.shadowColor = "transparent";

    // Double classical frame
    ctx.strokeStyle = o.ink || "#1B1713";
    ctx.lineWidth = 4;
    ctx.strokeRect(-cw / 2, -ch / 2, cw, ch);
    ctx.strokeStyle = o.accent || "#A12820";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-cw / 2 + 10, -ch / 2 + 10, cw - 20, ch - 20);

    // Diagonal warm gold specular sweep
    const sweepP = clamp((t - 0.12) / 0.45, 0, 1);
    if (sweepP > 0 && sweepP < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-cw / 2 + 12, -ch / 2 + 12, cw - 24, ch - 24);
      ctx.clip();
      const sxPos = -cw * 0.7 + cw * 1.6 * sweepP;
      const sg = ctx.createLinearGradient(sxPos - 90, -ch / 2, sxPos + 90, ch / 2);
      sg.addColorStop(0, "rgba(212, 168, 72, 0)");
      sg.addColorStop(0.5, "rgba(212, 168, 72, 0.24)");
      sg.addColorStop(1, "rgba(212, 168, 72, 0)");
      ctx.fillStyle = sg;
      ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.restore();
    }

    // Tag pill at top
    const fontSerif = o.fontSerif || "'Noto Serif SC', 'Source Han Serif SC', serif";
    if (o.tag) {
      ctx.fillStyle = o.accent || "#A12820";
      const tagW = Math.max(180, o.tag.length * 22 + 44);
      ctx.fillRect(-tagW / 2, -ch / 2 - 20, tagW, 38);
      ctx.fillStyle = "#FBF7EE";
      ctx.font = `700 20px ${fontSerif}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(o.tag, 0, -ch / 2 - 1);
    }

    // Hero text (auto-fit inside cw - 64 so 20+ char titles never clip)
    ctx.fillStyle = o.ink || "#1B1713";
    let tPx = o.titleSize || 44;
    ctx.font = `900 ${tPx}px ${fontSerif}`;
    while (ctx.measureText(o.title || "").width > cw - 64 && tPx > 24) {
      tPx -= 1;
      ctx.font = `900 ${tPx}px ${fontSerif}`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(o.title || "", 0, o.sub ? -22 : 0);

    // Sub line (auto-fit inside cw - 64)
    if (o.sub) {
      ctx.fillStyle = o.subInk || "#4D4238";
      let sPx = o.subSize || 23;
      ctx.font = `600 ${sPx}px ${fontSerif}`;
      while (ctx.measureText(o.sub).width > cw - 64 && sPx > 17) {
        sPx -= 1;
        ctx.font = `600 ${sPx}px ${fontSerif}`;
      }
      ctx.fillText(o.sub, 0, 46);
    }

    ctx.restore();
  }

  /**
   * 5. Vermilion Stamp Slam with Deterministic Ink Splatter
   */
  function vermilionStampSlam(ctx, cx, cy, text, p, opts) {
    const t = clamp(p, 0, 1);
    if (t <= 0.001) return;
    const o = opts || {};
    const color = o.color || "#A6231C";
    const size = o.size || 104;
    const angle = o.angle !== undefined ? o.angle : -0.14;

    const slamP = clamp(t / 0.24, 0, 1);
    const scale = slamP < 1 ? (2.6 - 1.66 * easeOutCubic(slamP)) : (0.94 + 0.06 * easeOutCubic(clamp((t - 0.24) / 0.16, 0, 1)));
    const alpha = clamp(t / 0.10, 0, 1);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Impact splatter droplets once stamp lands
    if (t > 0.18) {
      const sp = easeOutCubic(clamp((t - 0.18) / 0.35, 0, 1));
      ctx.fillStyle = color;
      for (let i = 0; i < 16; i++) {
        const a = hash(i * 5.7) * Math.PI * 2;
        const dist = (size * 0.55) + (18 + hash(i * 13.1) * 44) * sp;
        const r = 1.6 + hash(i * 19.3) * 3.4;
        ctx.globalAlpha = 0.65 * (1 - sp * 0.35);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stamp body
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.92 * alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.5;
    ctx.fillStyle = "rgba(166, 35, 28, 0.08)";
    const half = size / 2;
    ctx.fillRect(-half, -half, size, size);
    ctx.strokeRect(-half, -half, size, size);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-half + 6, -half + 6, size - 12, size - 12);

    ctx.fillStyle = color;
    const font = o.font || "'LXGW WenKai', 'Noto Serif SC', serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (text.length === 4) {
      ctx.font = `900 ${Math.round(size * 0.33)}px ${font}`;
      ctx.fillText(text[0], half * 0.38, -half * 0.36);
      ctx.fillText(text[1], half * 0.38, half * 0.38);
      ctx.fillText(text[2], -half * 0.38, -half * 0.36);
      ctx.fillText(text[3], -half * 0.38, half * 0.38);
    } else {
      ctx.font = `900 ${Math.round(size * 0.36)}px ${font}`;
      ctx.fillText(text, 0, 2);
    }
    ctx.restore();
  }

  /**
   * 6. Hand-Drawn Brush Highlight Sweep
   */
  function brushHighlightSweep(ctx, x, y, w, h, p, opts) {
    const t = easeOutCubic(clamp(p, 0, 1));
    if (t <= 0.001) return;
    const o = opts || {};
    ctx.save();
    ctx.fillStyle = o.color || "rgba(180, 48, 36, 0.22)";
    const curW = w * t;
    ctx.beginPath();
    ctx.moveTo(x, y + 3);
    ctx.lineTo(x + curW, y);
    ctx.lineTo(x + curW - 6, y + h);
    ctx.lineTo(x - 4, y + h - 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  window.CINEMA_FX = {
    cameraShakeOffset,
    inkBleedTransition,
    paperTearWipe,
    spotlightFocusHit,
    vermilionStampSlam,
    brushHighlightSweep
  };
})();
