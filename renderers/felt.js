/**
 * Antigravity Studio v3.0 — Handcrafted Wool & Felt Stop-Motion SDK (`window.FeltRenderer`)
 * =========================================================================================
 * Extracted & generalized from CERTIFIED Style #02 (`wool_felt_stopmotion`).
 * Core aesthetic rules enforced by code:
 *   - Procedural curled wool-fiber fabric patterns (NEVER flat solid fills)
 *   - Multi-pass fuzzy frayed cutout edges + 3D warm-top/cool-bottom plush bevels
 *   - Real 4-hole turned hardwood buttons & diagonal twisted wool-ply yarns + steel needle
 *   - Authentic 15fps handcrafted stop-motion micro-jitter + stitched felt subtitles (OFL fonts ONLY)
 */
(function (global) {
  "use strict";

  const R = global.STUDIO_RENDER;
  if (!R) throw new Error("FeltRenderer requires studio/renderers/common.js loaded first.");

  const DEFAULT_SWATCHES = {
    oatmeal:    ["#ECE2CF", "rgba(255,253,246,0.28)", "rgba(115,90,62,0.16)", 201],
    skyBlue:    ["#8EA9B8", "rgba(242,250,255,0.24)", "rgba(42,64,82,0.16)", 202],
    sage:       ["#6D896A", "rgba(225,244,216,0.22)", "rgba(28,48,28,0.20)", 203],
    forest:     ["#2F4E3D", "rgba(182,218,186,0.18)", "rgba(12,24,18,0.24)", 204],
    terracotta: ["#C9583E", "rgba(255,224,204,0.24)", "rgba(92,26,14,0.22)", 205],
    mustard:    ["#E0A63E", "rgba(255,246,208,0.26)", "rgba(130,80,16,0.20)", 206],
    cream:      ["#F7F0E3", "rgba(255,255,255,0.34)", "rgba(142,120,94,0.16)", 207],
    navy:       ["#27394D", "rgba(180,206,232,0.20)", "rgba(10,18,30,0.26)", 208],
    bark:       ["#6E462A", "rgba(215,175,135,0.20)", "rgba(38,20,10,0.26)", 209],
    slate:      ["#465362", "rgba(210,224,240,0.20)", "rgba(14,20,28,0.26)", 210],
  };

  class FeltRenderer {
    constructor(ctx, w, h, opts = {}) {
      this.ctx = ctx;
      this.w = w;
      this.h = h;
      this.scale = Math.min(w, h) / 1080;
      this.stopFps = opts.stopFps ?? 15;
      this.postPreset = "felt";
      this.swatches = Object.assign({}, DEFAULT_SWATCHES, opts.swatches || {});
      this.patterns = {};
      this.baseHexes = {};

      for (const [key, spec] of Object.entries(this.swatches)) {
        this.registerSwatch(key, spec[0], spec[1], spec[2], spec[3]);
      }
    }

    registerSwatch(name, baseHex, fiberLight, fiberDark, seed = 250) {
      const buf = R.createOffscreen(256, 256);
      const pCtx = buf.ctx;
      const r = R.makeRng(seed);

      pCtx.fillStyle = baseHex;
      pCtx.fillRect(0, 0, 256, 256);

      // Subtle woven linen/wool grain
      pCtx.strokeStyle = "rgba(0,0,0,0.032)";
      pCtx.lineWidth = 1;
      for (let i = 0; i < 256; i += 5) {
        pCtx.beginPath(); pCtx.moveTo(i, 0); pCtx.lineTo(i, 256); pCtx.stroke();
        pCtx.beginPath(); pCtx.moveTo(0, i); pCtx.lineTo(256, i); pCtx.stroke();
      }
      // Curled organic wool fibers
      for (let i = 0; i < 3000; i++) {
        const x = r() * 256;
        const y = r() * 256;
        const len = 4 + r() * 11;
        const ang = r() * Math.PI * 2;
        pCtx.strokeStyle = r() > 0.45 ? fiberLight : fiberDark;
        pCtx.lineWidth = 0.8 + r() * 1.2;
        pCtx.beginPath();
        pCtx.moveTo(x, y);
        pCtx.quadraticCurveTo(
          x + Math.cos(ang + 0.6) * len * 0.5,
          y + Math.sin(ang + 0.6) * len * 0.5,
          x + Math.cos(ang) * len,
          y + Math.sin(ang) * len
        );
        pCtx.stroke();
      }
      this.patterns[name] = this.ctx.createPattern(buf.canvas, "repeat");
      this.baseHexes[name] = baseHex;
    }

    /** Returns deterministic 15fps stop-motion frame index, stepped time, and micro-jitter. */
    stopMotion(t, amp = 2.0) {
      const stepIdx = Math.floor(t * this.stopFps);
      const ts = stepIdx / this.stopFps;
      const sr = R.makeRng(8800 + stepIdx * 37);
      return {
        stepIdx,
        ts,
        jx: (sr() - 0.5) * amp,
        jy: (sr() - 0.5) * amp,
      };
    }

    /** Fills studio felt backdrop with subtle top-left studio key light falloff. */
    drawBackdrop(ctx, swatchKey = "skyBlue", opts = {}) {
      ctx.save();
      if (opts.blurPx) ctx.filter = `blur(${opts.blurPx}px)`;
      ctx.fillStyle = this.patterns[swatchKey] || swatchKey;
      ctx.fillRect(-10, -10, this.w + 20, this.h + 20);
      ctx.restore();

      const keyX = opts.keyX ?? this.w * 0.28;
      const keyY = opts.keyY ?? this.h * 0.18;
      const studioGlow = ctx.createRadialGradient(keyX, keyY, 60, this.w * 0.5, this.h * 0.5, Math.hypot(this.w, this.h) * 0.72);
      studioGlow.addColorStop(0, "rgba(255,248,224,0.28)");
      studioGlow.addColorStop(1, "rgba(28,20,12,0.26)");
      ctx.fillStyle = studioGlow;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    /**
     * Plush Wool-Felt Cutout with directional studio shadow, frayed fuzzy outer fibers,
     * 3D inner warm-light / cool-shadow bevel, and optional inset running stitches.
     */
    drawPlushFelt(ctx, pathFn, swatchKey, opts = {}) {
      const pat = this.patterns[swatchKey] || swatchKey;
      const fuzzCol = opts.fuzzColor || this.baseHexes[swatchKey] || "#ECE2CF";
      const stitchCol = opts.stitchColor || null;

      ctx.save();
      ctx.shadowColor = opts.shadowColor || "rgba(34, 22, 12, 0.36)";
      ctx.shadowBlur = opts.shadowBlur ?? 24;
      ctx.shadowOffsetX = opts.shadowX ?? 7;
      ctx.shadowOffsetY = opts.shadowY ?? 14;
      pathFn(ctx);
      ctx.fillStyle = pat;
      ctx.fill();
      ctx.shadowColor = "transparent";

      // Fuzzy frayed wool-fiber outer rim (kills razor-sharp vector look)
      ctx.save();
      pathFn(ctx);
      ctx.strokeStyle = fuzzCol;
      ctx.lineWidth = opts.fuzzW ?? 6.2;
      ctx.lineCap = "round";
      ctx.setLineDash([2, 4.5]);
      ctx.globalAlpha = 0.55;
      ctx.stroke();
      ctx.lineWidth = (opts.fuzzW ?? 6.2) * 1.55;
      ctx.setLineDash([1.5, 7]);
      ctx.globalAlpha = 0.28;
      ctx.stroke();
      ctx.restore();

      // Clipped 3D plush inner bevel + running stitches
      ctx.save();
      pathFn(ctx);
      ctx.clip();

      ctx.lineWidth = opts.bevelW ?? 9.5;
      ctx.strokeStyle = "rgba(255, 250, 236, 0.36)";
      ctx.save(); ctx.translate(3, 4); pathFn(ctx); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = "rgba(28, 18, 10, 0.26)";
      ctx.save(); ctx.translate(-3, -4); pathFn(ctx); ctx.stroke(); ctx.restore();

      if (stitchCol && opts.stitchPathFn) {
        ctx.strokeStyle = stitchCol;
        ctx.lineWidth = opts.stitchW ?? 3.6;
        ctx.lineCap = "round";
        ctx.setLineDash(opts.stitchDash || [11, 12]);
        opts.stitchPathFn(ctx);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }

    /** Turned 4-Hole Wooden Button with crossed thread & studio shadow. */
    drawWoodButton(ctx, x, y, r, opts = {}) {
      const threadCol = opts.threadColor || "#C94B32";
      const rot = opts.rot ?? 0;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.shadowColor = "rgba(28,16,8,0.44)";
      ctx.shadowBlur = r * 0.55;
      ctx.shadowOffsetY = r * 0.30;

      const g = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r);
      g.addColorStop(0, "#D6A66D");
      g.addColorStop(0.7, "#9D6836");
      g.addColorStop(1, "#693F1A");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.strokeStyle = "rgba(255,238,210,0.38)"; ctx.lineWidth = Math.max(1.4, r * 0.11);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(50,26,10,0.48)"; ctx.lineWidth = Math.max(1.1, r * 0.09);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2); ctx.stroke();

      const d = r * 0.28;
      ctx.fillStyle = "#341B0B";
      for (const [hx, hy] of [[-d, -d], [d, -d], [-d, d], [d, d]]) {
        ctx.beginPath(); ctx.arc(hx, hy, r * 0.11, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = threadCol;
      ctx.lineWidth = Math.max(1.8, r * 0.18);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-d, -d); ctx.lineTo(d, d);
      ctx.moveTo(d, -d); ctx.lineTo(-d, d);
      ctx.stroke();
      ctx.restore();
    }

    /** Authentic Diagonal Twisted Wool-Ply Yarn along polyline; returns tip {x, y, ang}. */
    drawTwistedYarn(ctx, pts, progress = 1.0, opts = {}) {
      if (progress <= 0.005 || !pts || pts.length < 2) return null;
      const colBase = opts.colBase || "#A8321C";
      const colMid = opts.colMid || "#D64E32";
      const colHi = opts.colHi || "#F7A286";
      const thickness = opts.thickness ?? 13;

      const sampled = [];
      const totalSegs = pts.length - 1;
      const maxPos = R.clamp(progress, 0, 1) * totalSegs;
      for (let i = 0; i < totalSegs; i++) {
        if (i > maxPos) break;
        const fMax = Math.min(1, maxPos - i);
        const steps = Math.max(2, Math.ceil(fMax * 6));
        for (let s = 0; s < steps; s++) {
          const f = (s / steps) * fMax;
          sampled.push([R.lerp(pts[i][0], pts[i + 1][0], f), R.lerp(pts[i][1], pts[i + 1][1], f)]);
        }
        if (fMax >= 1 && i === totalSegs - 1) sampled.push(pts[totalSegs]);
      }
      if (sampled.length < 2) return null;

      ctx.save();
      ctx.shadowColor = "rgba(32, 18, 10, 0.40)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 6;
      ctx.strokeStyle = colBase;
      ctx.lineWidth = thickness;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      sampled.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      ctx.shadowColor = "transparent";

      ctx.strokeStyle = colMid;
      ctx.lineWidth = thickness * 1.25;
      ctx.setLineDash([1.5, 5]);
      ctx.globalAlpha = 0.35;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.setLineDash([]);

      const plyHalf = thickness * 0.48;
      for (let i = 1; i < sampled.length; i += 2) {
        const [x1, y1] = sampled[i - 1];
        const [x2, y2] = sampled[i];
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const nx = Math.cos(ang + Math.PI * 0.35) * plyHalf;
        const ny = Math.sin(ang + Math.PI * 0.35) * plyHalf;
        ctx.strokeStyle = i % 4 === 1 ? colHi : colMid;
        ctx.lineWidth = Math.max(2.0, thickness * 0.24);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x2 - nx, y2 - ny);
        ctx.lineTo(x2 + nx, y2 + ny);
        ctx.stroke();
      }
      ctx.restore();

      const last = sampled[sampled.length - 1];
      const prev = sampled[sampled.length - 2];
      return { x: last[0], y: last[1], ang: Math.atan2(last[1] - prev[1], last[0] - prev[0]) };
    }

    /** Metallic Sewing Needle trailing yarn. */
    drawMetallicNeedle(ctx, x, y, ang, sc = 1.0, yarnColor = "#C9442A") {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.scale(sc, sc);
      ctx.shadowColor = "rgba(18,12,8,0.48)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 9;
      const ng = ctx.createLinearGradient(0, -8, 0, 8);
      ng.addColorStop(0.0, "#6E7B85"); ng.addColorStop(0.32, "#FFFFFF");
      ng.addColorStop(0.55, "#CFD8DF"); ng.addColorStop(1.0, "#4B565E");
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.moveTo(52, 0);
      ctx.lineTo(-92, -7.5);
      ctx.quadraticCurveTo(-114, 0, -92, 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.fillStyle = "#2A1B14";
      ctx.beginPath(); ctx.ellipse(-82, 0, 14, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = yarnColor; ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-88, 0); ctx.quadraticCurveTo(-108, 10, -124, 4); ctx.stroke();
      ctx.restore();
    }

    /** Material-Native Stitched Cream Felt Subtitle Patch pinned by wooden buttons. */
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
      const padX = Math.round(46 * layout.scale);
      const padY = Math.round(18 * layout.scale);
      const boxW = maxLineW + padX * 2;
      const boxH = lines.length * lineH + padY * 2;
      const bx = (this.w - boxW) * 0.5;
      const by = y - boxH * 0.5;

      this.drawPlushFelt(
        ctx,
        cc => { cc.beginPath(); cc.roundRect(bx, by, boxW, boxH, 16 * layout.scale); },
        opts.swatch || "cream",
        {
          stitchColor: "rgba(201,88,62,0.72)",
          stitchPathFn: cc => { cc.beginPath(); cc.roundRect(bx + 10, by + 10, boxW - 20, boxH - 20, 10 * layout.scale); },
          stitchW: 2.8,
          shadowBlur: 22,
          shadowY: 12,
        }
      );

      const br = Math.max(8, 11 * layout.scale);
      this.drawWoodButton(ctx, bx + 24 * layout.scale, by + boxH * 0.5, br, { threadColor: "#C9442A", rot: 0.25 });
      this.drawWoodButton(ctx, bx + boxW - 24 * layout.scale, by + boxH * 0.5, br, { threadColor: "#2F4E3D", rot: -0.3 });

      ctx.fillStyle = "#22342A";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      lines.forEach((line, idx) => {
        ctx.fillText(line, this.w * 0.5, by + padY + (idx + 0.5) * lineH);
      });
      ctx.restore();
    }
  }

  FeltRenderer.DEFAULT_SWATCHES = DEFAULT_SWATCHES;
  global.FeltRenderer = FeltRenderer;
})(typeof window !== "undefined" ? window : globalThis);
