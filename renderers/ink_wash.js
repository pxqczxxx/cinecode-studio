/**
 * Antigravity Studio v3.0 — Song Dynasty Blue-Green Ink Wash Scroll SDK (`window.InkWashRenderer`)
 * =================================================================================================
 * Extracted & generalized from CERTIFIED Style #06 (`ink_wash_scroll`).
 * Core aesthetic rules enforced by code:
 *   - Aged Xuan-paper fiber & gold-fleck multiply overlay binding art + procedural layers into one scroll
 *   - Mineral azurite/malachite/ochre-gold Song mountain layers + drifting valley mist + river ripples
 *   - Calligraphic red-crowned cranes, vertical OFL LXGW WenKai inscriptions & distressed cinnabar seals
 *   - Symmetric silk brocade mounting borders (绫边装裱) & Xuan-silk colophon subtitles (ZERO KaiTi/Songti!)
 */
(function (global) {
  "use strict";

  const R = global.STUDIO_RENDER;
  if (!R) throw new Error("InkWashRenderer requires studio/renderers/common.js loaded first.");

  const DEFAULT_PALETTE = {
    xuanPaper: "#EFE5D0",
    silkBrocade: "#DFD1B5",
    ink: "#1B2421",
    malachite: "#3B6B5E",
    azurite: "#2B4D61",
    ochreGold: "#C8A154",
    cinnabar: "#B02E1E",
    deepJade: "#2A4A44",
  };

  class InkWashRenderer {
    constructor(w, h, opts = {}) {
      this.w = w;
      this.h = h;
      this.scale = Math.min(w, h) / 1080;
      this.pal = Object.assign({}, DEFAULT_PALETTE, opts.palette || {});
      this.seed = opts.seed ?? 6061;
      this.postPreset = "woodcut";
      this._bakeXuanGrain();
    }

    _bakeXuanGrain() {
      const buf = R.createOffscreen(this.w, this.h);
      const gCtx = buf.ctx;
      R.drawRagPaper(gCtx, this.w, this.h, { baseHex: this.pal.xuanPaper, seed: this.seed, vignette: 0.10, density: 0.85 });
      // Subtle antique gold leaf flecks (洒金宣纸)
      const rng = R.makeRng(this.seed + 11);
      const flecks = Math.round(70 * (this.w * this.h) / (1920 * 1080));
      for (let i = 0; i < flecks; i++) {
        gCtx.fillStyle = `rgba(206, 166, 78, ${(0.14 + rng() * 0.24).toFixed(2)})`;
        gCtx.fillRect(rng() * this.w, rng() * this.h, 2 + rng() * 4.5, 1.5 + rng() * 3.5);
      }
      this.grainCanvas = buf.canvas;
    }

    drawXuanBase(ctx) {
      ctx.drawImage(this.grainCanvas, 0, 0, this.w, this.h);
    }

    /** Multiplies unified Xuan-paper grain over painted & animated layers so they fuse as one scroll. */
    applyXuanOverlay(ctx, alpha = 0.22) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(this.grainCanvas, 0, 0, this.w, this.h);
      ctx.restore();
    }

    /** Procedural Song Blue-Green Mineral Mountain Layers (works 100% pure-code OR behind custom ink plates). */
    drawMineralMountains(ctx, t = 0, opts = {}) {
      const baseH = opts.horizonY ?? this.h * 0.68;
      const pan = (opts.panSpeed ?? 14) * t;
      const layers = [
        { yOff: -this.h * 0.16, amp: this.h * 0.12, freq: 0.0028, speed: 0.25, topCol: this.pal.azurite, botCol: "#D6CBB2", alpha: 0.58 },
        { yOff: -this.h * 0.06, amp: this.h * 0.14, freq: 0.0038, speed: 0.55, topCol: this.pal.malachite, botCol: "#DFD3BA", alpha: 0.82 },
        { yOff: this.h * 0.05,  amp: this.h * 0.11, freq: 0.0046, speed: 0.90, topCol: this.pal.deepJade, botCol: "#B9A77F", alpha: 0.94 },
      ];

      layers.forEach((L, idx) => {
        const g = ctx.createLinearGradient(0, baseH + L.yOff - L.amp, 0, baseH + L.yOff + L.amp * 1.4);
        g.addColorStop(0.0, L.topCol);
        g.addColorStop(0.62, R.mixHex(L.topCol, this.pal.ochreGold, 0.28));
        g.addColorStop(1.0, L.botCol);

        ctx.save();
        ctx.globalAlpha = L.alpha;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, this.h);
        for (let x = 0; x <= this.w + 20; x += 18) {
          const sx = x + pan * L.speed;
          const n = Math.sin(sx * L.freq + idx * 2.1) * 0.6 + Math.cos(sx * L.freq * 2.3 - idx) * 0.3 + Math.sin(sx * L.freq * 4.7) * 0.1;
          const py = baseH + L.yOff - Math.abs(n) * L.amp;
          ctx.lineTo(x, py);
        }
        ctx.lineTo(this.w, this.h);
        ctx.closePath();
        ctx.fill();

        // Delicate gilt-ochre mineral ridge rim (泥金勾勒)
        ctx.strokeStyle = R.rgba(this.pal.ochreGold, 0.36);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();

        // Drifting valley mist puff nestled between ridge planes
        this.drawOrganicMistPuff(
          ctx,
          this.w * (0.28 + idx * 0.24) + Math.sin(t * 0.4 + idx) * 45,
          baseH + L.yOff + L.amp * 0.28,
          this.w * 0.26,
          this.h * 0.06,
          0.42 - idx * 0.05
        );
      });
    }

    /** Soft drifting valley mist puff (zero hard edges). */
    drawOrganicMistPuff(ctx, cx, cy, rx, ry, alpha = 0.42) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(rx, 1));
      const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      g.addColorStop(0.0, `rgba(245, 238, 222, ${alpha.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(242, 234, 217, ${(alpha * 0.56).toFixed(3)})`);
      g.addColorStop(1.0, "rgba(242, 234, 217, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /** Calligraphic soaring red-crowned crane (丹顶鹤). */
    drawCalligraphicCrane(ctx, x, y, sc = 0.9, wingPhase = 0, alpha = 0.88) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      const wY = Math.sin(wingPhase) * 11;
      const wY2 = Math.sin(wingPhase - 0.5) * 8;

      ctx.strokeStyle = this.pal.ink;
      ctx.fillStyle = this.pal.ink;
      ctx.lineCap = "round"; ctx.lineJoin = "round";

      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-24, 3); ctx.quadraticCurveTo(-4, 0, 12, -1); ctx.quadraticCurveTo(22, -2, 30, -3);
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 3.2, -0.06, 0, Math.PI * 2); ctx.fill();

      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(2, -1); ctx.quadraticCurveTo(-8, -18 + wY2, -22, -11 + wY2 * 1.15); ctx.stroke();
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-2, 0); ctx.quadraticCurveTo(9, -22 + wY, 24, -12 + wY * 1.2); ctx.stroke();

      ctx.fillStyle = this.pal.cinnabar;
      ctx.beginPath(); ctx.arc(25, -3.5, 2.0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /** Distressed carved cinnabar seal (朱砂篆章 · 100% SIL OFL LXGW WenKai). */
    drawCinnabarSeal(ctx, cx, cy, txt1 = "青绿", txt2 = "水墨", opts = {}) {
      const sz = opts.size ?? 54;
      const half = sz * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = R.rgba(this.pal.cinnabar, 0.92);
      ctx.fillRect(-half, -half, sz, sz);
      ctx.strokeStyle = this.pal.xuanPaper;
      ctx.lineWidth = Math.max(1.8, sz * 0.044);
      ctx.strokeRect(-half * 0.82, -half * 0.82, sz * 0.82, sz * 0.82);

      ctx.fillStyle = this.pal.xuanPaper;
      ctx.font = `700 ${Math.round(sz * 0.33)}px ${R.FONTS.kai}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(txt1, 0, -sz * 0.17);
      ctx.fillText(txt2, 0, sz * 0.19);

      const sr = R.makeRng(opts.seed ?? 6677);
      for (let i = 0; i < 28; i++) {
        ctx.fillStyle = "rgba(239, 228, 204, 0.70)";
        ctx.beginPath();
        ctx.ellipse((sr() - 0.5) * sz, (sr() - 0.5) * sz, 0.8 + sr() * 1.8, 0.6 + sr() * 1.3, sr() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /** Classical vertical calligraphy inscription + cinnabar seal (OFL LXGW WenKai). */
    drawVerticalInscription(ctx, x, yStart, text, opts = {}) {
      const chars = Array.from(text);
      const fontSize = opts.fontSize ?? Math.round(46 * this.scale);
      const stepY = opts.stepY ?? Math.round(fontSize * 1.24);
      const alpha = opts.alpha ?? 0.90;

      ctx.save();
      ctx.globalAlpha = alpha;
      const midY = yStart + (chars.length * stepY) * 0.45;
      const halo = ctx.createRadialGradient(x, midY, 16, x, midY, chars.length * stepY * 0.72);
      halo.addColorStop(0, "rgba(238, 222, 182, 0.58)");
      halo.addColorStop(1, "rgba(238, 222, 182, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(x, midY, chars.length * stepY * 0.72, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = this.pal.ink;
      ctx.font = `700 ${fontSize}px ${R.FONTS.kai}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      chars.forEach((ch, idx) => ctx.fillText(ch, x, yStart + idx * stepY));

      if (opts.seal) {
        this.drawCinnabarSeal(ctx, x, yStart + chars.length * stepY + 18, opts.seal[0], opts.seal[1], { size: opts.sealSize ?? Math.round(44 * this.scale) });
      }
      ctx.restore();
    }

    /** Symmetric Song Dynasty Silk Brocade Mounting Borders (绫边装裱). */
    drawSilkBrocadeFrame(ctx, opts = {}) {
      const barH = opts.barH ?? Math.round(44 * this.scale);
      ctx.save();
      ctx.fillStyle = this.pal.silkBrocade;
      ctx.fillRect(0, 0, this.w, barH);
      ctx.fillRect(0, this.h - barH, this.w, barH);
      ctx.fillStyle = this.pal.deepJade;
      ctx.fillRect(0, barH, this.w, 3.5);
      ctx.fillRect(0, this.h - barH - 3.5, this.w, 3.5);
      ctx.fillStyle = this.pal.ochreGold;
      ctx.fillRect(0, barH + 3.5, this.w, 1.5);
      ctx.fillRect(0, this.h - barH - 5, this.w, 1.5);
      ctx.restore();
    }

    /** Material-Native Xuan-Silk Colophon Subtitle Plaque (100% SIL OFL Noto Serif SC). */
    drawSubtitle(ctx, text, opts = {}) {
      if (!text) return;
      const layout = R.getSafeLayout(this.w, this.h);
      const fontSize = opts.fontSize ?? Math.round((layout.isPortrait ? 36 : 34) * layout.scale);
      const y = opts.y ?? layout.subtitleY;

      ctx.save();
      ctx.font = `700 ${fontSize}px ${R.FONTS.serif}`;
      const lines = R.wrapText(ctx, text, opts.maxWidth ?? layout.subtitleMaxW);
      const lineH = Math.round(fontSize * 1.4);
      const maxLineW = Math.max(...lines.map(l => ctx.measureText(l).width));
      const padX = Math.round(40 * layout.scale);
      const padY = Math.round(16 * layout.scale);
      const boxW = maxLineW + padX * 2;
      const boxH = lines.length * lineH + padY * 2;
      const bx = (this.w - boxW) * 0.5;
      const by = y - boxH * 0.5;

      ctx.fillStyle = "rgba(22, 32, 30, 0.16)";
      ctx.fillRect(bx + 6, by + 6, boxW, boxH);
      ctx.fillStyle = "rgba(244, 236, 218, 0.92)";
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = this.pal.deepJade;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(bx, by, boxW, boxH);
      ctx.strokeStyle = this.pal.ochreGold;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx + 7, by + 7, boxW - 14, boxH - 14);

      ctx.fillStyle = this.pal.ink;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      lines.forEach((line, idx) => ctx.fillText(line, this.w * 0.5, by + padY + (idx + 0.5) * lineH));
      ctx.restore();
    }
  }

  InkWashRenderer.DEFAULT_PALETTE = DEFAULT_PALETTE;
  global.InkWashRenderer = InkWashRenderer;
})(typeof window !== "undefined" ? window : globalThis);
