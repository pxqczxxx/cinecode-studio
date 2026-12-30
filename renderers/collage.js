/**
 * Antigravity Studio v3.0 — Vintage Newspaper & Collage Zine SDK (`window.CollageRenderer`)
 * ==========================================================================================
 * Extracted & generalized from CERTIFIED Style #07 (`collage_zine`).
 * Core aesthetic rules enforced by code:
 *   - Warm top-lit dark kraft cutting desk with drafting mat grid
 *   - High-frequency fibrous hand-torn paper edges + white cotton pulp rim + lifted-corner shadows
 *   - Translucent serrated masking tape, perforated postage stamps, real micro-printed newsprint
 *   - Variable-radius duotone halftone clipping generator + multiply fluorescent highlighter marker
 *   - 12fps tactile stop-motion jitter & torn-slip subtitles (100% SIL OFL fonts)
 */
(function (global) {
  "use strict";

  const R = global.STUDIO_RENDER;
  if (!R) throw new Error("CollageRenderer requires studio/renderers/common.js loaded first.");

  const DEFAULT_PALETTE = {
    deskBg: "#221D19",
    newsprint: "#EAE0C9",
    ivory: "#F5EFE2",
    ink: "#181A1C",
    vermilion: "#C94426",
    mustard: "#EBB844",
    navyStamp: "#22466B",
    highlight: "rgba(246, 206, 62, 0.78)",
  };

  class CollageRenderer {
    constructor(w, h, opts = {}) {
      this.w = w;
      this.h = h;
      this.scale = Math.min(w, h) / 1080;
      this.pal = Object.assign({}, DEFAULT_PALETTE, opts.palette || {});
      this.stopFps = opts.stopFps ?? 12;
      this.seed = opts.seed ?? 7701;
      this.postPreset = "woodcut";
      this._bakeDesk();
    }

    _bakeDesk() {
      const buf = R.createOffscreen(this.w, this.h);
      const dCtx = buf.ctx;
      R.drawRagPaper(dCtx, this.w, this.h, { baseHex: this.pal.deskBg, seed: this.seed, vignette: 0.30, density: 0.85 });

      const step = Math.max(40, Math.round(58 * this.scale));
      dCtx.strokeStyle = "rgba(242,232,212,0.055)";
      dCtx.lineWidth = 1;
      for (let x = 0; x < this.w; x += step) { dCtx.beginPath(); dCtx.moveTo(x, 0); dCtx.lineTo(x, this.h); dCtx.stroke(); }
      for (let y = 0; y < this.h; y += step) { dCtx.beginPath(); dCtx.moveTo(0, y); dCtx.lineTo(this.w, y); dCtx.stroke(); }

      const topSpot = dCtx.createRadialGradient(this.w * 0.48, this.h * 0.35, 80, this.w * 0.5, this.h * 0.46, Math.hypot(this.w, this.h) * 0.65);
      topSpot.addColorStop(0, "rgba(255,238,204,0.13)");
      topSpot.addColorStop(1, "rgba(8,6,5,0.58)");
      dCtx.fillStyle = topSpot;
      dCtx.fillRect(0, 0, this.w, this.h);
      this.deskCanvas = buf.canvas;
    }

    /** Returns 12fps stop-motion step, quantized time, and deterministic micro-rotation jitter fn. */
    stopMotion(t) {
      const step = Math.floor(t * this.stopFps);
      const ts = step / this.stopFps;
      const jr = R.makeRng(7900 + step * 23);
      return { step, ts, jRot: (amp = 0.015) => (jr() - 0.5) * amp };
    }

    drawDeskBase(ctx) {
      ctx.drawImage(this.deskCanvas, 0, 0, this.w, this.h);
    }

    /** High-frequency fibrous hand-torn paper slip with lifted shadow & internal paper grain. */
    drawTornPaper(ctx, x, y, w, h, rot = 0, fillCol = this.pal.ivory, seed = 7101, drawInner = null) {
      const r = R.makeRng(seed);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      const pathFn = cc => {
        cc.beginPath();
        cc.moveTo(-w * 0.5, -h * 0.5);
        for (let tx = -w * 0.5 + 9; tx < w * 0.5; tx += 9) cc.lineTo(tx, -h * 0.5 + (r() - 0.5) * 7.2);
        cc.lineTo(w * 0.5, -h * 0.5);
        for (let ty = -h * 0.5 + 9; ty < h * 0.5; ty += 9) cc.lineTo(w * 0.5 + (r() - 0.5) * 7.2, ty);
        cc.lineTo(w * 0.5, h * 0.5);
        for (let tx = w * 0.5 - 9; tx > -w * 0.5; tx -= 9) cc.lineTo(tx, h * 0.5 + (r() - 0.5) * 7.2);
        cc.lineTo(-w * 0.5, h * 0.5);
        for (let ty = h * 0.5 - 9; ty > -h * 0.5; ty -= 9) cc.lineTo(-w * 0.5 + (r() - 0.5) * 7.2, ty);
        cc.closePath();
      };

      ctx.shadowColor = "rgba(0,0,0,0.50)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetX = 8;
      ctx.shadowOffsetY = 14;
      pathFn(ctx);
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.strokeStyle = "rgba(255,250,238,0.72)";
      ctx.lineWidth = 3.0;
      ctx.stroke();

      if (drawInner) {
        ctx.save();
        pathFn(ctx);
        ctx.clip();
        drawInner(ctx, w, h);
        const nr = R.makeRng(seed + 55);
        const grains = Math.min(600, Math.floor((w * h) / 420));
        for (let i = 0; i < grains; i++) {
          ctx.fillStyle = nr() > 0.5 ? "rgba(255,250,240,0.06)" : "rgba(20,15,10,0.08)";
          ctx.fillRect((nr() - 0.5) * w, (nr() - 0.5) * h, 1.5 + nr() * 3, 1.5);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    /** Translucent serrated-end masking tape (锯齿美纹纸胶带). */
    drawSerratedTape(ctx, x, y, w, h, rot = -0.35) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -h * 0.5); ctx.lineTo(w * 0.5, -h * 0.5);
      for (let ty = -h * 0.5 + 5; ty < h * 0.5; ty += 6) ctx.lineTo(w * 0.5 + ((Math.abs(ty) % 12 < 6) ? 5 : -2), ty);
      ctx.lineTo(w * 0.5, h * 0.5); ctx.lineTo(-w * 0.5, h * 0.5);
      for (let ty = h * 0.5 - 5; ty > -h * 0.5; ty -= 6) ctx.lineTo(-w * 0.5 - ((Math.abs(ty) % 12 < 6) ? 5 : -2), ty);
      ctx.closePath();

      ctx.shadowColor = "rgba(0,0,0,0.22)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
      ctx.fillStyle = "rgba(235, 220, 178, 0.74)";
      ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.strokeStyle = "rgba(255,252,240,0.28)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-w * 0.35, -h * 0.2); ctx.lineTo(w * 0.3, h * 0.15); ctx.stroke();
      ctx.restore();
    }

    /** Vintage perforated postage stamp with circular ink postmark. */
    drawPostageStamp(ctx, x, y, opts = {}) {
      const rot = opts.rot ?? 0.12;
      const year = opts.year || "1899";
      const label = opts.label || "POSTAGE";
      const sc = opts.scale ?? 1.0;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      ctx.shadowColor = "rgba(0,0,0,0.36)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 8;
      ctx.fillStyle = this.pal.ivory; ctx.fillRect(-52, -62, 104, 124);
      ctx.shadowColor = "transparent";
      ctx.fillStyle = opts.color || this.pal.navyStamp; ctx.fillRect(-42, -52, 84, 104);
      ctx.strokeStyle = this.pal.ivory; ctx.lineWidth = 2; ctx.strokeRect(-36, -46, 72, 92);
      ctx.fillStyle = this.pal.ivory;
      ctx.font = `900 28px ${R.FONTS.serif}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(year, 0, -10);
      ctx.font = `700 13px ${R.FONTS.mono}`; ctx.fillText(label, 0, 24);
      ctx.strokeStyle = "rgba(28,24,22,0.55)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(28, 34, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    /** Generates a reusable offscreen variable-radius duotone halftone plate from `lumFn(x, y) -> [0..1]`. */
    createHalftonePlate(w, h, lumFn, opts = {}) {
      const buf = R.createOffscreen(w, h);
      const c = buf.ctx;
      const pitch = opts.pitch ?? 7;
      const bg = opts.bg || "#1A1614";
      const hiCol = opts.hiColor || "#F5E4BE";
      const midCol = opts.midColor || "#D66534";

      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      for (let py = pitch * 0.5; py < h; py += pitch) {
        const rowShift = (Math.floor(py / pitch) % 2 === 0) ? pitch * 0.5 : 0;
        for (let px = pitch * 0.5; px < w; px += pitch) {
          const l = R.clamp(lumFn(px, py), 0, 1);
          const rad = l * (pitch * 0.54);
          if (rad > 0.4) {
            c.fillStyle = l > 0.72 ? hiCol : midCol;
            c.beginPath(); c.arc(px + rowShift, py, rad, 0, Math.PI * 2); c.fill();
          }
        }
      }
      return buf.canvas;
    }

    /** Generates a cached authentic 3-column micro-printed newspaper sheet (zero fake grey bars!). */
    createNewspaperCanvas(w = 880, h = 960, opts = {}) {
      const buf = R.createOffscreen(w, h);
      const nCtx = buf.ctx;
      R.drawRagPaper(nCtx, w, h, { baseHex: this.pal.newsprint, seed: opts.seed ?? 7702, vignette: 0.16, density: 0.9 });

      const creaseG = nCtx.createLinearGradient(0, h * 0.48, 0, h * 0.52);
      creaseG.addColorStop(0, "rgba(50,38,24,0)");
      creaseG.addColorStop(0.5, "rgba(50,38,24,0.16)");
      creaseG.addColorStop(1, "rgba(255,250,240,0.18)");
      nCtx.fillStyle = creaseG; nCtx.fillRect(0, h * 0.48, w, h * 0.04);

      const masthead = opts.masthead || "THE DAILY CHRONICLE";
      nCtx.fillStyle = "#1E1B18";
      nCtx.font = `900 ${Math.round(w * 0.058)}px ${R.FONTS.serif}`;
      nCtx.textAlign = "center";
      nCtx.fillText(masthead, w * 0.5, h * 0.082);
      nCtx.fillRect(w * 0.045, h * 0.10, w * 0.91, 4);
      nCtx.fillRect(w * 0.045, h * 0.11, w * 0.91, 1.5);

      const lines = opts.lines || [
        "IN THE QUIET HOURS AFTER", "MIDNIGHT, THE PRESSES ROLL", "WITH FRESH INK AND PAPER",
        "CUTTINGS FROM ARCHIVES.", "EACH FRAGMENT CARRIES THE", "GRAIN OF COTTON PULP AND",
        "THE WARMTH OF HAND-TORN", "EDGES TAPED ONTO A DESK.", "ANALOG PRINT CRAFTSMANSHIP",
        "MEETS DETERMINISTIC MOTION.", "THE EYE NATURALLY PAUSES", "AT TACTILE CONTRASTS.",
      ];
      const colW = (w * 0.91) / 3;
      for (let col = 0; col < 3; col++) {
        const cx = w * 0.045 + col * colW + 8;
        if (col > 0) {
          nCtx.strokeStyle = "rgba(42,36,30,0.30)"; nCtx.lineWidth = 1.2;
          nCtx.beginPath(); nCtx.moveTo(cx - 8, h * 0.14); nCtx.lineTo(cx - 8, h * 0.95); nCtx.stroke();
        }
        nCtx.fillStyle = "#221E1A";
        nCtx.font = `900 ${Math.round(w * 0.021)}px ${R.FONTS.serif}`; nCtx.textAlign = "left";
        nCtx.fillText((opts.headers || ["ARCHIVE NOTE", "FIELD STUDY", "EDITORIAL"])[col], cx, h * 0.165);
        nCtx.fillRect(cx, h * 0.174, colW - 22, 2);

        nCtx.fillStyle = "rgba(34,30,26,0.78)";
        nCtx.font = `500 ${Math.round(w * 0.0155)}px ${R.FONTS.serif}`;
        const rowH = Math.max(18, Math.round(h * 0.025));
        for (let row = 0; row < 28; row++) {
          const ly = h * 0.205 + row * rowH;
          if (ly > h * 0.94) break;
          nCtx.fillText(lines[(row + col * 5) % lines.length], cx, ly);
        }
      }
      return buf.canvas;
    }

    /** Authentic Multiply Fluorescent Highlighter Stroke across text. */
    drawHighlighterStroke(ctx, x1, y, w, h, progress = 1.0, col = this.pal.highlight) {
      const p = R.clamp(progress, 0, 1);
      if (p <= 0.01) return;
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x1, y - h * 0.45);
      ctx.lineTo(x1 + w * p, y - h * 0.55);
      ctx.lineTo(x1 + w * p - 6, y + h * 0.48);
      ctx.lineTo(x1 - 4, y + h * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /** Material-Native Hand-Torn Paper Slip Subtitle pinned by serrated tape (OFL fonts ONLY). */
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
      const padX = Math.round(42 * layout.scale);
      const padY = Math.round(18 * layout.scale);
      const boxW = maxLineW + padX * 2;
      const boxH = lines.length * lineH + padY * 2;

      this.drawTornPaper(ctx, this.w * 0.5, y, boxW, boxH, opts.rot ?? -0.01, opts.fill || this.pal.ivory, opts.seed ?? 7311, c => {
        if (opts.highlightProgress) {
          this.drawHighlighterStroke(c, -maxLineW * 0.52, 4, maxLineW * 1.04, fontSize * 0.88, opts.highlightProgress);
        }
        c.fillStyle = this.pal.ink;
        c.font = `700 ${fontSize}px ${R.FONTS.serif}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        lines.forEach((line, idx) => {
          const ly = -boxH * 0.5 + padY + (idx + 0.5) * lineH;
          c.fillText(line, 0, ly);
        });
      });

      this.drawSerratedTape(ctx, this.w * 0.5 - boxW * 0.45, y - boxH * 0.42, 74 * layout.scale, 22 * layout.scale, -0.52);
      this.drawSerratedTape(ctx, this.w * 0.5 + boxW * 0.45, y + boxH * 0.42, 74 * layout.scale, 22 * layout.scale, -0.46);
      ctx.restore();
    }
  }

  CollageRenderer.DEFAULT_PALETTE = DEFAULT_PALETTE;
  global.CollageRenderer = CollageRenderer;
})(typeof window !== "undefined" ? window : globalThis);
