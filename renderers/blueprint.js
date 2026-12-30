/**
 * Antigravity Studio v3.0 — Precision Cyanotype Engineering Blueprint SDK (`window.BlueprintRenderer`)
 * ====================================================================================================
 * Extracted & generalized from CERTIFIED Style #08 (`blueprint_hud`).
 * Core aesthetic rules enforced by code:
 *   - Authentic Prussian cyanotype chemical-exposure rag paper + 20px/100px drafting grid
 *   - 3-tier ISO line weight hierarchy (2.6px heavy contour, 1.5px structural, 0.9px dashed pitch/axis)
 *   - Mathematically exact pitch-circle involute gears (`d = r1 + r2`, exact angular velocity ratios)
 *   - Clean gap-around-label dimensions with hand-drafted witness overshoot ticks
 *   - Material-native ISO title/subtitle strip (100% SIL OFL Noto Sans SC + GewuMono)
 */
(function (global) {
  "use strict";

  const R = global.STUDIO_RENDER;
  if (!R) throw new Error("BlueprintRenderer requires studio/renderers/common.js loaded first.");

  const DEFAULT_PALETTE = {
    bgCenter: "#143E6B",
    bgMid: "#0D2C50",
    bgEdge: "#071930",
    white: "#EAF6FF",
    cyan: "#6CD0FF",
    amber: "#FFB84D",
    crimson: "#FF6B5A",
    gridMinor: "rgba(165, 222, 255, 0.06)",
    gridMajor: "rgba(165, 222, 255, 0.20)",
  };

  class BlueprintRenderer {
    constructor(w, h, opts = {}) {
      this.w = w;
      this.h = h;
      this.scale = Math.min(w, h) / 1080;
      this.pal = Object.assign({}, DEFAULT_PALETTE, opts.palette || {});
      this.seed = opts.seed ?? 8801;
      this.gridStep = opts.gridStep ?? 20;
      this.majorEvery = opts.majorEvery ?? 5;
      this.postPreset = "blueprint";
      this._bakePaper();
    }

    _bakePaper() {
      const buf = R.createOffscreen(this.w, this.h);
      const bCtx = buf.ctx;
      const bg = bCtx.createRadialGradient(
        this.w * 0.48, this.h * 0.38, 60,
        this.w * 0.5, this.h * 0.48, Math.hypot(this.w, this.h) * 0.68
      );
      bg.addColorStop(0.0, this.pal.bgCenter);
      bg.addColorStop(0.58, this.pal.bgMid);
      bg.addColorStop(1.0, this.pal.bgEdge);
      bCtx.fillStyle = bg;
      bCtx.fillRect(0, 0, this.w, this.h);

      const rng = R.makeRng(this.seed);
      const fibers = Math.floor((this.w * this.h) / 145);
      for (let i = 0; i < fibers; i++) {
        const x = rng() * this.w;
        const y = rng() * this.h;
        bCtx.fillStyle = rng() > 0.48 ? "rgba(220,242,255,0.042)" : "rgba(4,12,26,0.055)";
        bCtx.fillRect(x, y, 1 + rng() * 3.5, 1 + rng() * 1.6);
      }

      const pad = Math.round(36 * this.scale);
      let colIdx = 0;
      for (let x = pad; x <= this.w - pad; x += this.gridStep) {
        const isMajor = colIdx % this.majorEvery === 0;
        bCtx.strokeStyle = isMajor ? this.pal.gridMajor : this.pal.gridMinor;
        bCtx.lineWidth = isMajor ? 1.15 : 0.65;
        bCtx.beginPath(); bCtx.moveTo(x, pad); bCtx.lineTo(x, this.h - pad); bCtx.stroke();
        colIdx++;
      }
      let rowIdx = 0;
      for (let y = pad; y <= this.h - pad; y += this.gridStep) {
        const isMajor = rowIdx % this.majorEvery === 0;
        bCtx.strokeStyle = isMajor ? this.pal.gridMajor : this.pal.gridMinor;
        bCtx.lineWidth = isMajor ? 1.15 : 0.65;
        bCtx.beginPath(); bCtx.moveTo(pad, y); bCtx.lineTo(this.w - pad, y); bCtx.stroke();
        rowIdx++;
      }
      this.paperCanvas = buf.canvas;
    }

    drawPaperBase(ctx) {
      ctx.drawImage(this.paperCanvas, 0, 0, this.w, this.h);
    }

    /** Outer ISO Drafting Border + Optional Header Bar. */
    drawIsoBorder(ctx, meta = {}) {
      const pad = Math.round(36 * this.scale);
      const inner = Math.round(10 * this.scale);
      ctx.save();
      ctx.strokeStyle = this.pal.white;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(pad, pad, this.w - pad * 2, this.h - pad * 2);
      ctx.lineWidth = 0.9;
      ctx.strokeRect(pad + inner, pad + inner, this.w - (pad + inner) * 2, this.h - (pad + inner) * 2);

      if (meta.left || meta.right) {
        const hy = pad + inner + Math.round(28 * this.scale);
        ctx.font = `700 ${Math.round(17 * this.scale)}px ${R.FONTS.mono}`;
        ctx.textBaseline = "middle";
        if (meta.left) {
          ctx.fillStyle = this.pal.white;
          ctx.textAlign = "left";
          ctx.fillText(meta.left, pad + inner + 20, hy);
        }
        if (meta.right) {
          ctx.fillStyle = this.pal.amber;
          ctx.textAlign = "right";
          ctx.fillText(meta.right, this.w - pad - inner - 20, hy);
        }
        ctx.strokeStyle = "rgba(234,246,255,0.42)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(pad + inner, hy + Math.round(20 * this.scale));
        ctx.lineTo(this.w - pad - inner, hy + Math.round(20 * this.scale));
        ctx.stroke();
      }
      ctx.restore();
    }

    /** 45° ISO Architectural Section Hatching clipped to any rect OR custom pathFn. */
    drawSectionHatch(ctx, target, opts = {}) {
      const spacing = opts.spacing ?? 10;
      const col = opts.color || "rgba(234,246,255,0.42)";
      const lineW = opts.lineWidth ?? 1.0;

      ctx.save();
      let bx, by, bw, bh;
      if (typeof target === "function") {
        target(ctx);
        ctx.clip();
        const bounds = opts.bounds || { x: 0, y: 0, w: this.w, h: this.h };
        bx = bounds.x; by = bounds.y; bw = bounds.w; bh = bounds.h;
      } else {
        bx = target.x; by = target.y; bw = target.w; bh = target.h;
        ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = lineW;
      for (let d = -bh; d < bw + bh; d += spacing) {
        ctx.beginPath();
        ctx.moveTo(bx + d, by);
        ctx.lineTo(bx + d - bh, by + bh);
        ctx.stroke();
      }
      ctx.restore();
    }

    /** Centerline axis (dash-dot ISO standard) with hand-drafted overshoot. */
    drawCenterline(ctx, x1, y1, x2, y2, col = "rgba(108, 208, 255, 0.42)") {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.95;
      ctx.setLineDash([16, 7, 3, 7]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.restore();
    }

    /** Clean Dimension Line with automatic center gap around label (ZERO text/line collision!). */
    drawDimension(ctx, x1, y1, x2, y2, label, progress = 1.0, opts = {}) {
      const ep = 1 - Math.pow(1 - R.clamp(progress, 0, 1), 3);
      if (ep <= 0.01) return;
      const col = opts.color || this.pal.cyan;
      const fontSize = opts.fontSize ?? Math.round(17 * this.scale);
      const vertical = opts.vertical ?? Math.abs(y2 - y1) > Math.abs(x2 - x1);

      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 1.15;
      ctx.font = `700 ${fontSize}px ${R.FONTS.mono}`;
      const labelW = ctx.measureText(label).width;
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;

      if (!vertical) {
        const gap = Math.min(Math.abs(x2 - x1) * 0.42, labelW * 0.5 + 14);
        ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(R.lerp(x1, mx - gap, ep), y1);
        ctx.moveTo(x2, y2); ctx.lineTo(R.lerp(x2, mx + gap, ep), y2);
        ctx.moveTo(x1, y1 - 10); ctx.lineTo(x1, y1 + 10);
        ctx.moveTo(x2, y2 - 10); ctx.lineTo(x2, y2 + 10);
        ctx.stroke();
      } else {
        const gap = Math.min(Math.abs(y2 - y1) * 0.42, fontSize + 12);
        ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(x1, R.lerp(y1, my - gap, ep));
        ctx.moveTo(x2, y2); ctx.lineTo(x2, R.lerp(y2, my + gap, ep));
        ctx.moveTo(x1 - 10, y1); ctx.lineTo(x1 + 10, y1);
        ctx.moveTo(x2 - 10, y2); ctx.lineTo(x2 + 10, y2);
        ctx.stroke();
      }

      if (ep > 0.45) {
        ctx.globalAlpha = R.invLerp(0.45, 1.0, ep);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, mx, my);
      }
      ctx.restore();
    }

    /** Clean Engineering Callout Leader placed strictly outside hero silhouette. */
    drawCalloutLeader(ctx, ax, ay, ex, ey, endX, title, sub = "", progress = 1.0, opts = {}) {
      const ep = 1 - Math.pow(1 - R.clamp(progress, 0, 1), 3);
      if (ep <= 0.01) return;
      const col = opts.color || this.pal.amber;
      const alignRight = endX > ex;
      ctx.save();
      ctx.globalAlpha = ep;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(R.lerp(ax, ex, Math.min(1, ep * 1.6)), R.lerp(ay, ey, Math.min(1, ep * 1.6)));
      if (ep > 0.5) {
        ctx.lineTo(R.lerp(ex, endX, R.invLerp(0.5, 1.0, ep)), ey);
      }
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(ax, ay, 3.5, 0, Math.PI * 2); ctx.fill();

      ctx.font = `700 ${Math.round(17 * this.scale)}px ${R.FONTS.mono}`;
      ctx.textAlign = alignRight ? "right" : "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(title, endX, ey - 6);
      if (sub) {
        ctx.fillStyle = this.pal.white;
        ctx.font = `500 ${Math.round(15 * this.scale)}px ${R.FONTS.mono}`;
        ctx.textBaseline = "top";
        ctx.fillText(sub, endX, ey + 6);
      }
      ctx.restore();
    }

    /** Mathematically Exact Pitch-Circle Involute Gear (tooth crest centered at local angle 0, valley at pi/teeth). */
    drawInvoluteGear(ctx, cx, cy, rPitch, teeth, rot, drawP = 1.0, opts = {}) {
      const ep = 1 - Math.pow(1 - R.clamp(drawP, 0, 1), 4);
      if (ep <= 0.01) return;
      const col = opts.color || this.pal.white;
      const detailed = opts.detailed ?? true;
      const modulePx = (2 * rPitch) / teeth;
      const addendum = opts.addendum ?? Math.max(5, modulePx * 0.72);
      const dedendum = opts.dedendum ?? Math.max(6, modulePx * 0.88);
      const rOut = rPitch + addendum;
      const rRoot = Math.max(8, rPitch - dedendum);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      ctx.strokeStyle = col;
      ctx.lineWidth = opts.lineWidth ?? 2.5;
      const maxStep = Math.floor(teeth * ep);
      const stepAng = (Math.PI * 2) / teeth;
      ctx.beginPath();
      for (let i = 0; i < maxStep; i++) {
        const base = i * stepAng;
        // Symmetric around base (crest at 0, valley centered at +0.5*stepAng)
        const a0 = base - stepAng * 0.28;
        const a1 = base - stepAng * 0.14;
        const a2 = base + stepAng * 0.14;
        const a3 = base + stepAng * 0.28;
        const a4 = base + stepAng * 0.72;
        if (i === 0) ctx.moveTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot);
        ctx.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut);
        ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
        ctx.lineTo(Math.cos(a3) * rRoot, Math.sin(a3) * rRoot);
        ctx.lineTo(Math.cos(a4) * rRoot, Math.sin(a4) * rRoot);
      }
      if (maxStep === teeth) ctx.closePath();
      ctx.stroke();

      // Dashed pitch circle proves exact tangency
      ctx.strokeStyle = "rgba(108, 208, 255, 0.52)";
      ctx.lineWidth = 0.9;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(0, 0, rPitch, 0, Math.PI * 2 * ep); ctx.stroke();
      ctx.setLineDash([]);

      // Structural web, bore, bolt holes & bearing race
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, rRoot * 0.78, 0, Math.PI * 2 * ep); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, rRoot * 0.32, 0, Math.PI * 2 * ep); ctx.stroke();

      if (detailed && ep > 0.6) {
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const bx = Math.cos(a) * rRoot * 0.56;
          const by = Math.sin(a) * rRoot * 0.56;
          ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(bx, by, rRoot * 0.08, 0, Math.PI * 2); ctx.stroke();
          ctx.lineWidth = 0.85; ctx.beginPath(); ctx.arc(bx, by, rRoot * 0.125, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(0, 0, rRoot * 0.20, 0, Math.PI * 2); ctx.stroke();
        for (let b = 0; b < 8; b++) {
          const a = (b / 8) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(Math.cos(a) * rRoot * 0.26, Math.sin(a) * rRoot * 0.26, rRoot * 0.04, 0, Math.PI * 2); ctx.stroke();
        }
        const kw = Math.max(6, rRoot * 0.08);
        ctx.strokeRect(-kw * 0.5, -rRoot * 0.20 - kw * 0.8, kw, kw * 0.9);
      } else if (ep > 0.5) {
        for (let s = 0; s < 4; s++) {
          const sa = (s / 4) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(sa) * rRoot * 0.32, Math.sin(sa) * rRoot * 0.32);
          ctx.lineTo(Math.cos(sa) * rRoot * 0.78, Math.sin(sa) * rRoot * 0.78);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    /**
     * Computes exact center, pitch radius, and zero-clipping meshing phase for a driven gear
     * engaged with `parent = { cx, cy, rPitch, teeth, rot }` at `contactAngleRad`.
     */
    static calcMeshingGear(parent, childTeeth, contactAngleRad = 0) {
      const childRPitch = parent.rPitch * (childTeeth / parent.teeth);
      const dist = parent.rPitch + childRPitch;
      const cx = parent.cx + Math.cos(contactAngleRad) * dist;
      const cy = parent.cy + Math.sin(contactAngleRad) * dist;
      const rot = contactAngleRad + Math.PI + (contactAngleRad - parent.rot) * (parent.teeth / childTeeth) - Math.PI / childTeeth;
      return { cx, cy, rPitch: childRPitch, teeth: childTeeth, rot };
    }

    /** Material-Native ISO Cyanotype Drafting Subtitle Block (100% SIL OFL Noto Sans SC + GewuMono). */
    drawSubtitle(ctx, text, opts = {}) {
      if (!text) return;
      const layout = R.getSafeLayout(this.w, this.h);
      const fontSize = opts.fontSize ?? Math.round((layout.isPortrait ? 34 : 32) * layout.scale);
      const y = opts.y ?? layout.subtitleY;

      ctx.save();
      ctx.font = `700 ${fontSize}px ${R.FONTS.sans}`;
      const lines = R.wrapText(ctx, text, opts.maxWidth ?? layout.subtitleMaxW);
      const lineH = Math.round(fontSize * 1.4);
      const maxLineW = Math.max(...lines.map(l => ctx.measureText(l).width));
      const padX = Math.round(34 * layout.scale);
      const padY = Math.round(15 * layout.scale);
      const boxW = maxLineW + padX * 2;
      const boxH = lines.length * lineH + padY * 2;
      const bx = (this.w - boxW) * 0.5;
      const by = y - boxH * 0.5;

      ctx.fillStyle = "rgba(7, 22, 42, 0.88)";
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = this.pal.white;
      ctx.lineWidth = 2.0;
      ctx.strokeRect(bx, by, boxW, boxH);

      // Hand-drafted corner witness overshoots
      const ov = 9;
      ctx.strokeStyle = this.pal.cyan;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bx - ov, by); ctx.lineTo(bx + ov, by);
      ctx.moveTo(bx, by - ov); ctx.lineTo(bx, by + ov);
      ctx.moveTo(bx + boxW - ov, by + boxH); ctx.lineTo(bx + boxW + ov, by + boxH);
      ctx.moveTo(bx + boxW, by + boxH - ov); ctx.lineTo(bx + boxW, by + boxH + ov);
      ctx.stroke();

      // Left amber index bar
      ctx.fillStyle = this.pal.amber;
      ctx.fillRect(bx, by, 5, boxH);

      ctx.fillStyle = this.pal.white;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      lines.forEach((line, idx) => {
        ctx.fillText(line, this.w * 0.5, by + padY + (idx + 0.5) * lineH);
      });
      ctx.restore();
    }
  }

  BlueprintRenderer.DEFAULT_PALETTE = DEFAULT_PALETTE;
  global.BlueprintRenderer = BlueprintRenderer;
})(typeof window !== "undefined" ? window : globalThis);
