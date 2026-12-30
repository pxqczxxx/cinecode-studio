/**
 * Antigravity Studio v3.0 — Classical Woodcut & Copperplate Engraving SDK (`window.WoodcutRenderer`)
 * ===================================================================================================
 * Extracted & generalized from CERTIFIED Style #03 (`woodcut_carving`).
 * Core aesthetic rules enforced by code:
 *   - ZERO digital soft alpha gradients for light/glow -> pure SDF horizontal woodcut hatching
 *   - Tapered pointed gouge cuts with organic hand-knife wobble
 *   - Authentic laid rag-paper base + 15fps boiling pressed dry-ink speckle overlay
 *   - Material-native stone seal, woodblock folio border, and carved cartouche subtitles (OFL fonts ONLY)
 */
(function (global) {
  "use strict";

  const R = global.STUDIO_RENDER;
  if (!R) throw new Error("WoodcutRenderer requires studio/renderers/common.js loaded first.");

  const DEFAULT_PALETTE = {
    ink: "#151D21",
    inkMid: "#222E34",
    parchment: "#EDE0C6",
    parchmentWarm: "#F4E9D2",
    vermilion: "#B63621",
    ochre: "#B9853B",
  };

  class WoodcutRenderer {
    constructor(w, h, opts = {}) {
      this.w = w;
      this.h = h;
      this.scale = Math.min(w, h) / 1080;
      this.pal = Object.assign({}, DEFAULT_PALETTE, opts.palette || {});
      this.seed = opts.seed ?? 3301;
      this.boilFps = opts.boilFps ?? 15;
      this.postPreset = "woodcut";

      this._bakePaper();
      this._bakeSpeckle();
    }

    _bakePaper() {
      const buf = R.createOffscreen(this.w, this.h);
      R.drawRagPaper(buf.ctx, this.w, this.h, {
        baseHex: this.pal.parchment,
        seed: this.seed,
        vignette: 0.16,
        laidLines: true,
        density: 1.0,
      });
      this.paperCanvas = buf.canvas;
    }

    _bakeSpeckle() {
      const buf = R.createOffscreen(this.w, this.h);
      const sCtx = buf.ctx;
      const pr = R.makeRng(this.seed + 17);
      const count = Math.floor((this.w * this.h) / 310);
      const pRgba = R.rgba(this.pal.parchment, 0.16);
      const iRgba = R.rgba(this.pal.ink, 0.12);
      for (let i = 0; i < count; i++) {
        const x = pr() * this.w;
        const y = pr() * this.h;
        sCtx.fillStyle = pr() > 0.5 ? pRgba : iRgba;
        sCtx.fillRect(x, y, 1.4 + pr() * 3.2, 1.0 + pr() * 2.1);
      }
      this.speckleCanvas = buf.canvas;
    }

    /** Returns quantized boiling step & time for authentic 15fps pressed woodblock feel. */
    boilTime(t) {
      const step = Math.floor(t * this.boilFps);
      return { step, ts: step / this.boilFps };
    }

    /** Paints heavy rag-paper background. */
    drawPaperBase(ctx) {
      ctx.drawImage(this.paperCanvas, 0, 0, this.w, this.h);
    }

    /** Paints subtle 15fps shifting pressed dry-ink speckle grain over the whole plate. */
    applyInkGrain(ctx, t) {
      const { step } = this.boilTime(t);
      const ox = ((step % 3) - 1) * 2;
      const oy = (((step >> 1) % 3) - 1) * 2;
      ctx.drawImage(this.speckleCanvas, ox, oy);
    }

    /** Tapered pointed woodcut gouge stroke with organic knife wobble. */
    drawGougeLine(ctx, x1, y1, x2, y2, maxW = 2.4, col = this.pal.ink, seed = 4100) {
      const r = R.makeRng(seed);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 1.5) return;
      const nx = -dy / len;
      const ny = dx / len;
      const wob = Math.min(4.0, len * 0.04) * (r() - 0.5);
      const mx = (x1 + x2) * 0.5 + nx * wob;
      const my = (y1 + y2) * 0.5 + ny * wob;

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx + nx * maxW * 0.5, my + ny * maxW * 0.5, x2, y2);
      ctx.quadraticCurveTo(mx - nx * maxW * 0.5, my - ny * maxW * 0.5, x1, y1);
      ctx.closePath();
      ctx.fill();
    }

    /**
     * Continuous SDF-Modulated Horizontal Woodcut Sky-Hatching (ZERO digital alpha blur!).
     * lightSources: array of
     *   { type: 'halo', x, y, innerR, outerR, strength? }
     *   { type: 'beam', x, y, angle, halfSpread, maxDist, strength? }
     */
    drawSdfHatchedSky(ctx, rect, lightSources = [], opts = {}) {
      const { x: rx, y: ry, w: rw, h: rh } = rect;
      const rowStep = opts.rowStep ?? 6.2;
      const colStep = opts.colStep ?? 6.0;
      const topThick = opts.topThick ?? 5.1;
      const botThick = opts.botThick ?? 3.6;
      const inkCol = opts.inkColor || this.pal.ink;

      ctx.save();
      ctx.fillStyle = opts.baseColor || this.pal.parchment;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = inkCol;

      for (let y = ry + rowStep * 0.6; y < ry + rh; y += rowStep) {
        const yNorm = R.invLerp(ry, ry + rh, y);
        const baseThick = R.lerp(topThick, botThick, yNorm);
        for (let x = rx; x < rx + rw; x += colStep) {
          const cx = x + colStep * 0.5;
          let factor = 1.0;

          for (let i = 0; i < lightSources.length; i++) {
            const ls = lightSources[i];
            if (ls.type === "halo") {
              const d = Math.hypot(cx - ls.x, y - ls.y);
              const f = R.smoothstep(ls.innerR ?? 90, ls.outerR ?? 220, d);
              const s = ls.strength ?? 1.0;
              factor = Math.min(factor, R.lerp(1.0, f, s));
            } else if (ls.type === "beam") {
              const dx = cx - ls.x;
              const dy = y - ls.y;
              const dist = Math.hypot(dx, dy);
              const maxD = ls.maxDist ?? 720;
              if (dist > 10 && dist < maxD) {
                let ptAng = Math.atan2(dy, dx);
                let diff = Math.abs(Math.atan2(Math.sin(ptAng - ls.angle), Math.cos(ptAng - ls.angle)));
                const spread = ls.halfSpread ?? 0.14;
                const angMask = 1 - R.smoothstep(spread * 0.35, spread, diff);
                const distMask = 1 - R.smoothstep(maxD * 0.35, maxD, dist);
                const s = ls.strength ?? 0.92;
                factor = Math.min(factor, 1 - angMask * distMask * s);
              }
            }
          }

          const thick = baseThick * factor;
          if (thick > 0.32) {
            ctx.fillRect(x, y - thick * 0.5, colStep + 0.45, thick);
          }
        }
      }
      ctx.restore();
    }

    /**
     * Fills any closed shape with authentic woodblock ink/parchment + clipped contour hatching
     * and shadow-side cross-hatching (gives real 3D sculptural volume without soft gradients!).
     */
    fillContourHatch(ctx, pathFn, bounds, opts = {}) {
      const fillCol = opts.fillColor || this.pal.parchment;
      const hatchCol = opts.hatchColor || this.pal.ink;
      const outlineCol = opts.outlineColor !== undefined ? opts.outlineColor : this.pal.ink;
      const outlineW = opts.outlineWidth ?? 3.6;
      const spacing = opts.spacing ?? 6.0;
      const shadowSide = opts.shadowSide || "right"; // 'right' | 'left' | 'bottom' | 'full'
      const crossHatch = opts.crossHatch ?? true;
      const angle = opts.angle ?? 0;
      const seed = opts.seed ?? 4300;

      ctx.save();
      pathFn(ctx);
      ctx.fillStyle = fillCol;
      ctx.fill();

      ctx.save();
      pathFn(ctx);
      ctx.clip();

      const { x, y, w, h } = bounds;
      const diag = Math.hypot(w, h);
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;

      ctx.save();
      if (angle !== 0) {
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.translate(-cx, -cy);
      }

      let idx = 0;
      for (let sy = y - diag * 0.15; sy <= y + h + diag * 0.15; sy += spacing) {
        let sx1 = x - 8;
        let sx2 = x + w + 8;
        let lineW = opts.lineWidth ?? 2.2;
        if (shadowSide === "right") {
          const jitter = Math.sin(sy * 0.06) * w * 0.06;
          sx1 = x + w * (opts.shadowStart ?? 0.42) + jitter;
        } else if (shadowSide === "left") {
          const jitter = Math.sin(sy * 0.06) * w * 0.06;
          sx2 = x + w * (1 - (opts.shadowStart ?? 0.42)) + jitter;
        } else if (shadowSide === "bottom") {
          const prog = R.invLerp(y + h * (opts.shadowStart ?? 0.35), y + h, sy);
          if (prog <= 0) { idx++; continue; }
          lineW = (opts.lineWidth ?? 2.0) * (0.55 + prog * 0.85);
        }
        this.drawGougeLine(ctx, sx1, sy, sx2, sy, lineW, hatchCol, seed + idx * 7);
        idx++;
      }

      if (crossHatch) {
        const crossStart = shadowSide === "right" ? x + w * 0.68 : (shadowSide === "left" ? x : x + w * 0.65);
        const crossEnd = shadowSide === "left" ? x + w * 0.32 : x + w + 6;
        let cIdx = 0;
        for (let sx = crossStart; sx <= crossEnd; sx += spacing * 1.15) {
          this.drawGougeLine(ctx, sx, y - 8, sx + h * 0.14, y + h + 8, (opts.lineWidth ?? 2.0) * 0.85, hatchCol, seed + 500 + cIdx * 11);
          cIdx++;
        }
      }
      ctx.restore();
      ctx.restore();

      if (outlineCol && outlineW > 0) {
        pathFn(ctx);
        ctx.strokeStyle = outlineCol;
        ctx.lineWidth = outlineW;
        ctx.lineJoin = "round";
        ctx.stroke();
      }
      ctx.restore();
    }

    /** Baroque Engraved Cloud sculpted via tapered lower hatch lines. */
    drawEngravedCloud(ctx, cx, cy, sc = 1.0, seedBase = 5200) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      const cloudPath = cc => {
        cc.beginPath();
        cc.moveTo(-132, 20);
        cc.bezierCurveTo(-148, -6, -114, -34, -84, -22);
        cc.bezierCurveTo(-72, -62, -20, -70, 8, -40);
        cc.bezierCurveTo(36, -72, 92, -52, 96, -16);
        cc.bezierCurveTo(132, -18, 146, 8, 118, 22);
        cc.quadraticCurveTo(40, 30, -18, 20);
        cc.quadraticCurveTo(-76, 30, -132, 20);
        cc.closePath();
      };
      cloudPath(ctx);
      ctx.fillStyle = this.pal.parchment;
      ctx.fill();
      ctx.lineWidth = 1.9;
      ctx.strokeStyle = this.pal.ink;
      ctx.stroke();

      ctx.save();
      cloudPath(ctx);
      ctx.clip();
      for (let row = 0; row < 11; row++) {
        const y = -6 + row * 4.2;
        this.drawGougeLine(
          ctx,
          -138 + row * 7, y,
          138 - row * 6, y + Math.sin(row * 0.9) * 2.2,
          1.7 + row * 0.14, this.pal.ink, seedBase + row * 13
        );
      }
      ctx.restore();
      ctx.restore();
    }

    /** Contour-Hatched Woodcut Sea Wave Band. */
    drawEngravedWaveBand(ctx, rect, yBase, amp, freq, phase, opts = {}) {
      const { x: rx, w: rw, y: ry, h: rh } = rect;
      const bottomY = ry + rh;
      const wavePath = cc => {
        cc.beginPath();
        cc.moveTo(rx, bottomY);
        for (let x = rx; x <= rx + rw + 12; x += 12) {
          const wy = yBase + Math.sin(x * freq + phase) * amp + Math.cos(x * freq * 2.3 - phase) * (amp * 0.36);
          cc.lineTo(x, wy);
        }
        cc.lineTo(rx + rw, bottomY);
        cc.closePath();
      };
      wavePath(ctx);
      ctx.fillStyle = opts.dark ? this.pal.ink : this.pal.inkMid;
      ctx.fill();

      ctx.save();
      wavePath(ctx);
      ctx.clip();
      const rows = opts.rows ?? 9;
      for (let row = 0; row < rows; row++) {
        const dy = row * 12;
        ctx.strokeStyle = this.pal.parchment;
        ctx.lineWidth = row < 2 ? 3.0 : (row < 5 ? 2.0 : 1.25);
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let x = rx; x <= rx + rw + 14; x += 14) {
          const wy = yBase + dy + Math.sin(x * freq + phase + row * 0.32) * (amp * (1 - row * 0.06));
          if (Math.floor((x + row * 29) / 28) % 3 === 0 && row > 2) {
            ctx.moveTo(x, wy);
          } else {
            x === rx ? ctx.moveTo(x, wy) : ctx.lineTo(x, wy);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    /** Distressed Carved Stone Seal Stamp (100% SIL OFL LXGW WenKai / Noto Serif SC!). */
    drawStoneSeal(ctx, cx, cy, line1 = "印记", line2 = "刻本", opts = {}) {
      const sz = opts.size ?? 96;
      const half = sz * 0.5;
      const sr = R.makeRng(opts.seed ?? 9911);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(opts.rotation ?? -0.06);

      ctx.fillStyle = opts.color || this.pal.vermilion;
      ctx.fillRect(-half, -half, sz, sz);
      ctx.fillStyle = this.pal.parchment;
      ctx.fillRect(-half * 0.82, -half * 0.82, sz * 0.82, sz * 0.82);
      ctx.fillStyle = opts.color || this.pal.vermilion;
      ctx.fillRect(-half * 0.72, -half * 0.72, sz * 0.72, sz * 0.72);

      ctx.fillStyle = this.pal.parchment;
      ctx.font = `700 ${Math.round(sz * 0.285)}px ${R.FONTS.kai}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(line1, 0, -sz * 0.15);
      ctx.fillText(line2, 0, sz * 0.17);

      // Organic antique stone-chip speckles
      const chips = Math.round(sz * 0.62);
      for (let i = 0; i < chips; i++) {
        ctx.fillStyle = this.pal.parchment;
        ctx.beginPath();
        ctx.ellipse(
          (sr() - 0.5) * sz * 1.02,
          (sr() - 0.5) * sz * 1.02,
          1.0 + sr() * (sz * 0.028),
          0.7 + sr() * (sz * 0.018),
          sr() * Math.PI, 0, Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }

    /** Double-Rule Classical Woodblock Folio Frame. */
    drawFolioFrame(ctx, opts = {}) {
      const pad = opts.pad ?? Math.round(34 * this.scale);
      const inner = opts.innerGap ?? Math.round(10 * this.scale);
      ctx.save();
      ctx.strokeStyle = this.pal.ink;
      ctx.lineWidth = Math.max(3, 6 * this.scale);
      ctx.strokeRect(pad, pad, this.w - pad * 2, this.h - pad * 2);
      ctx.lineWidth = Math.max(1.4, 2.2 * this.scale);
      ctx.strokeRect(pad + inner, pad + inner, this.w - (pad + inner) * 2, this.h - (pad + inner) * 2);
      ctx.restore();
    }

    /**
     * Material-Native Woodcut Subtitle Cartouche (ZERO modern web pill UI!).
     */
    drawSubtitle(ctx, text, opts = {}) {
      if (!text) return;
      const layout = R.getSafeLayout(this.w, this.h);
      const fontSize = opts.fontSize ?? Math.round((layout.isPortrait ? 38 : 36) * layout.scale);
      const y = opts.y ?? layout.subtitleY;

      ctx.save();
      ctx.font = `700 ${fontSize}px ${R.FONTS.serif}`;
      const lines = R.wrapText(ctx, text, opts.maxWidth ?? layout.subtitleMaxW);
      const lineH = Math.round(fontSize * 1.38);
      const maxLineW = Math.max(...lines.map(l => ctx.measureText(l).width));
      const padX = Math.round(32 * layout.scale);
      const padY = Math.round(16 * layout.scale);
      const boxW = maxLineW + padX * 2;
      const boxH = lines.length * lineH + padY * 2;
      const bx = (this.w - boxW) * 0.5;
      const by = y - boxH * 0.5;

      // Hand-inked parchment slip with hard woodblock drop offset
      ctx.fillStyle = this.pal.ink;
      ctx.fillRect(bx + 5, by + 5, boxW, boxH);
      ctx.fillStyle = this.pal.parchmentWarm;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = this.pal.ink;
      ctx.lineWidth = 3.0;
      ctx.strokeRect(bx, by, boxW, boxH);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx + 5, by + 5, boxW - 10, boxH - 10);

      // Vermilion diamond corner studs
      ctx.fillStyle = this.pal.vermilion;
      for (const [dx, dy] of [[bx + 12, by + boxH * 0.5], [bx + boxW - 12, by + boxH * 0.5]]) {
        ctx.beginPath();
        ctx.moveTo(dx, dy - 6); ctx.lineTo(dx + 6, dy);
        ctx.lineTo(dx, dy + 6); ctx.lineTo(dx - 6, dy);
        ctx.closePath(); ctx.fill();
      }

      ctx.fillStyle = this.pal.ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      lines.forEach((line, idx) => {
        const ly = by + padY + (idx + 0.5) * lineH;
        ctx.fillText(line, this.w * 0.5, ly);
      });
      ctx.restore();
    }
  }

  WoodcutRenderer.DEFAULT_PALETTE = DEFAULT_PALETTE;
  global.WoodcutRenderer = WoodcutRenderer;
})(typeof window !== "undefined" ? window : globalThis);
