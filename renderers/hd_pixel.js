/**
 * Antigravity Studio v3.0 — HD-2D Volumetric Pixel Art SDK (`window.HDPixelRenderer`)
 * ====================================================================================
 * Extracted & generalized from CERTIFIED Style #04 (`hd_pixel_art`).
 * Authentic Octopath-style HD-2D architecture:
 *   - Integer-pixel art painted onto crisp offscreen pixel layers (pixelScale 4–6x)
 *   - Composited onto HD canvas at silky 60fps floating-point sub-pixel coordinates
 *   - Ordered Bayer 4x4 dithering gradients, seamless sub-pixel parallax strips
 *   - Silky 60fps mirrored sine-wave water reflection & Gaussian-feathered volumetric light cones
 *   - Material-native RPG bevelled dialogue subtitle plate (100% SIL OFL fonts)
 */
(function (global) {
  "use strict";

  const R = global.STUDIO_RENDER;
  if (!R) throw new Error("HDPixelRenderer requires studio/renderers/common.js loaded first.");

  const BAYER_4X4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  class HDPixelRenderer {
    constructor(w, h, opts = {}) {
      this.w = w;
      this.h = h;
      this.pixelScale = opts.pixelScale ?? 6;
      this.pw = Math.ceil(w / this.pixelScale);
      this.ph = Math.ceil(h / this.pixelScale);
      this.postPreset = "hd_pixel";
      this._refBuf = null;
    }

    /** Creates an offscreen integer-pixel canvas layer. */
    createPixelLayer(pw = this.pw, ph = this.ph) {
      const buf = R.createOffscreen(pw, ph);
      return {
        canvas: buf.canvas,
        ctx: buf.ctx,
        pw,
        ph,
        clear: () => buf.ctx.clearRect(0, 0, pw, ph),
        px: (x, y, w, h, col) => {
          buf.ctx.fillStyle = col;
          buf.ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
        },
        circle: (cx, cy, r, col) => {
          buf.ctx.fillStyle = col;
          const ri = Math.ceil(r);
          for (let dy = -ri; dy <= ri; dy++) {
            for (let dx = -ri; dx <= ri; dx++) {
              if (dx * dx + dy * dy <= r * r + 0.25) {
                buf.ctx.fillRect(Math.floor(cx + dx), Math.floor(cy + dy), 1, 1);
              }
            }
          }
        },
      };
    }

    /** Draws a vertical Bayer 4x4 ordered-dither pixel gradient across a pixel layer. */
    fillBayerSky(layer, colors, yStart = 0, height = layer.ph) {
      const n = colors.length;
      if (n < 2) return;
      const bandH = height / (n - 1);
      for (let y = 0; y < height; y++) {
        const pos = y / bandH;
        const idx = Math.min(n - 2, Math.floor(pos));
        const frac = pos - idx;
        const cA = colors[idx];
        const cB = colors[idx + 1];
        for (let x = 0; x < layer.pw; x++) {
          const thresh = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16.0;
          layer.ctx.fillStyle = frac > thresh ? cB : cA;
          layer.ctx.fillRect(x, yStart + y, 1, 1);
        }
      }
    }

    /** Blits a crisp pixel layer onto the HD canvas at silky sub-pixel float offsets! */
    blitLayer(ctx, layer, dstX = 0, dstY = 0, scaleMul = 1.0) {
      const s = this.pixelScale * scaleMul;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(layer.canvas, 0, 0, layer.pw, layer.ph, dstX, dstY, layer.pw * s, layer.ph * s);
      ctx.restore();
    }

    /** Seamless horizontally-scrolling pixel strip at 60fps floating-point velocity. */
    blitParallaxStrip(ctx, stripLayer, speedPxPerSec, t, dstY, scaleMul = 1.0) {
      const s = this.pixelScale * scaleMul;
      const spanHD = stripLayer.pw * s;
      const shift = ((t * speedPxPerSec) % spanHD + spanHD) % spanHD;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      for (let x = -shift; x < this.w + spanHD; x += spanHD) {
        ctx.drawImage(stripLayer.canvas, 0, 0, stripLayer.pw, stripLayer.ph, x, dstY, spanHD, stripLayer.ph * s);
      }
      ctx.restore();
    }

    /**
     * Silky 60fps Mirrored Sine-Wave Water Reflection captured live from upper HD canvas.
     */
    drawWaterReflection(ctx, waterY, waterH, t, opts = {}) {
      const captureH = opts.captureH ?? Math.min(waterY, Math.round(waterH * 1.25));
      if (!this._refBuf || this._refBuf.canvas.width !== this.w || this._refBuf.canvas.height !== captureH) {
        this._refBuf = R.createOffscreen(this.w, captureH);
      }
      const srcTop = Math.max(0, waterY - captureH);
      this._refBuf.ctx.clearRect(0, 0, this.w, captureH);
      this._refBuf.ctx.drawImage(ctx.canvas, 0, srcTop, this.w, captureH, 0, 0, this.w, captureH);

      ctx.save();
      ctx.fillStyle = opts.waterBase || "#091224";
      ctx.fillRect(0, waterY, this.w, waterH);

      const band = opts.bandPx ?? this.pixelScale;
      const ampBase = opts.rippleAmp ?? 6.5;
      const speed = opts.rippleSpeed ?? 4.6;
      const baseAlpha = opts.alpha ?? 0.56;
      ctx.imageSmoothingEnabled = false;

      for (let wy = 0; wy < waterH; wy += band) {
        const srcY = Math.max(0, captureH - band - Math.floor(wy * 1.12));
        const ripple = Math.sin(wy * 0.075 + t * speed) * (ampBase + wy * 0.05);
        ctx.globalAlpha = Math.max(0.05, baseAlpha * (1 - wy / (waterH * 1.05)));
        ctx.drawImage(this._refBuf.canvas, 0, srcY, this.w, band, ripple, waterY + wy, this.w, band);
      }
      ctx.restore();
    }

    /** Gaussian-feathered volumetric light cone (screen-blended). */
    drawVolumetricCone(ctx, x, y, topHalfW, spreadHalfW, len, opts = {}) {
      const colHex = opts.color || "#FFC65C";
      const alpha = opts.alpha ?? 0.36;
      const blurPx = opts.blurPx ?? 24;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.filter = `blur(${blurPx}px)`;
      const cg = ctx.createLinearGradient(x, y, x, y + len);
      cg.addColorStop(0.0, R.rgba(colHex, alpha));
      cg.addColorStop(0.55, R.rgba(colHex, alpha * 0.42));
      cg.addColorStop(1.0, R.rgba(colHex, 0));
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(x - topHalfW, y);
      ctx.lineTo(x + topHalfW, y);
      ctx.lineTo(x + spreadHalfW, y + len);
      ctx.lineTo(x - spreadHalfW, y + len);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /** Warm/cool radial atmospheric bloom halo (screen-blended). */
    drawVolumetricHalo(ctx, x, y, innerR, outerR, colorHex = "#FFD278", alpha = 0.42) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const g = ctx.createRadialGradient(x, y, innerR, x, y, outerR);
      g.addColorStop(0, R.rgba(colorHex, alpha));
      g.addColorStop(0.42, R.rgba(colorHex, alpha * 0.34));
      g.addColorStop(1, R.rgba(colorHex, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, outerR, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /** Material-Native Octopath HD-2D Bevelled RPG Dialogue Subtitle Box (OFL fonts ONLY). */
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
      const padX = Math.round(38 * layout.scale);
      const padY = Math.round(18 * layout.scale);
      const boxW = Math.ceil((maxLineW + padX * 2) / this.pixelScale) * this.pixelScale;
      const boxH = Math.ceil((lines.length * lineH + padY * 2) / this.pixelScale) * this.pixelScale;
      const bx = Math.round((this.w - boxW) * 0.5);
      const by = Math.round(y - boxH * 0.5);

      ctx.fillStyle = "rgba(8, 13, 26, 0.90)";
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = opts.borderColor || "#FFD278";
      ctx.lineWidth = 3.0;
      ctx.strokeRect(bx, by, boxW, boxH);
      ctx.strokeStyle = "rgba(255, 210, 120, 0.36)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx + 7, by + 7, boxW - 14, boxH - 14);

      // Corner pixel studs
      ctx.fillStyle = opts.borderColor || "#FFD278";
      const s = this.pixelScale;
      ctx.fillRect(bx - s * 0.5, by - s * 0.5, s, s);
      ctx.fillRect(bx + boxW - s * 0.5, by - s * 0.5, s, s);
      ctx.fillRect(bx - s * 0.5, by + boxH - s * 0.5, s, s);
      ctx.fillRect(bx + boxW - s * 0.5, by + boxH - s * 0.5, s, s);

      ctx.fillStyle = "#FFF5D6";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      lines.forEach((line, idx) => {
        ctx.fillText(line, this.w * 0.5, by + padY + (idx + 0.5) * lineH);
      });
      ctx.restore();
    }
  }

  global.HDPixelRenderer = HDPixelRenderer;
})(typeof window !== "undefined" ? window : globalThis);
