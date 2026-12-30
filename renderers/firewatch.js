/**
 * Antigravity Studio v3.0 — Firewatch 7-Layer Atmospheric Silhouette Parallax SDK (`window.FirewatchRenderer`)
 * ============================================================================================================
 * Extracted & generalized from CERTIFIED Style #01 (`firewatch_parallax`).
 * Core aesthetic rules enforced by code:
 *   - Multi-band warm-to-deep atmospheric perspective (distant lit ochre -> near deep espresso silhouette)
 *   - Organic asymmetric conifer pines with visible slender trunks & irregular drooping boughs
 *   - Layered atmospheric haze bands separating every mountain depth plane
 *   - Material-native swallowtail ribbon badges & warm silhouette subtitle plates (100% SIL OFL fonts)
 */
(function (global) {
  "use strict";

  const R = global.STUDIO_RENDER;
  if (!R) throw new Error("FirewatchRenderer requires studio/renderers/common.js loaded first.");

  const PRESETS = {
    sunset_gold: {
      skyStops: ["#F09B32", "#F9B84A", "#FDE08B", "#DF7A27"],
      sunCore: "#FFF5CA",
      sunHalo: "#FFE088",
      layers: ["#E3872A", "#C75E1E", "#A23D19", "#6C2213", "#3C110B", "#190705"],
      mistRGB: ["252,206,112", "245,165,75", "230,120,48"],
      accent: "#EFA53A",
      inkDark: "#190705",
      textLight: "#FCE39A",
    },
    alpine_twilight: {
      skyStops: ["#1E3458", "#4D6D94", "#B8C7D6", "#E5B488"],
      sunCore: "#FFF4DC",
      sunHalo: "#F5CA92",
      layers: ["#6984A0", "#49617D", "#31445E", "#213044", "#151F2E", "#0C121B"],
      mistRGB: ["214,224,236", "168,188,210", "110,136,166"],
      accent: "#E8A94B",
      inkDark: "#0C121B",
      textLight: "#F2ECE0",
    },
    crimson_dusk: {
      skyStops: ["#4A1936", "#8F2D42", "#DF6442", "#F4AF5E"],
      sunCore: "#FFF0C6",
      sunHalo: "#F99F60",
      layers: ["#B54338", "#8B292E", "#641C25", "#43111B", "#290A12", "#140408"],
      mistRGB: ["248,162,102", "205,94,74", "145,46,56"],
      accent: "#F4AF5E",
      inkDark: "#140408",
      textLight: "#FCE6C2",
    },
  };

  class FirewatchRenderer {
    constructor(w, h, opts = {}) {
      this.w = w;
      this.h = h;
      this.scale = Math.min(w, h) / 1080;
      const preset = PRESETS[opts.preset || "sunset_gold"] || PRESETS.sunset_gold;
      this.pal = Object.assign({}, preset, opts.palette || {});
      this.postPreset = "noir_gold";
    }

    /** Paints rich multi-stop sunset sky, glowing sun disc, and soft volumetric clouds. */
    drawSkyAndSun(ctx, sunX, sunY, sunR, t = 0, scrollY = 0, opts = {}) {
      const skyH = opts.skyHeight ?? this.h * 0.72;
      const stops = this.pal.skyStops;
      const skyG = ctx.createLinearGradient(0, 0, 0, skyH);
      stops.forEach((col, i) => skyG.addColorStop(i / (stops.length - 1), col));
      ctx.fillStyle = skyG;
      ctx.fillRect(0, 0, this.w, this.h);

      // Soft backlit volumetric clouds
      ctx.save();
      ctx.translate(0, -scrollY * 0.08);
      const clouds = opts.clouds || [
        { x: this.w * 0.22 + t * 5, y: sunY - sunR * 0.85, rx: this.w * 0.19, ry: sunR * 0.36, a: 0.24 },
        { x: this.w * 0.34 + t * 3.5, y: sunY - sunR * 1.1, rx: this.w * 0.13, ry: sunR * 0.28, a: 0.28 },
        { x: this.w * 0.76 - t * 4, y: sunY - sunR * 1.5, rx: this.w * 0.22, ry: sunR * 0.38, a: 0.20 },
        { x: this.w * 0.65 - t * 3, y: sunY - sunR * 0.5, rx: this.w * 0.15, ry: sunR * 0.24, a: 0.25 },
      ];
      for (const cl of clouds) {
        const g = ctx.createRadialGradient(cl.x, cl.y + cl.ry * 0.2, cl.ry * 0.2, cl.x, cl.y, cl.rx);
        g.addColorStop(0, R.rgba(this.pal.sunCore, cl.a));
        g.addColorStop(0.55, R.rgba(this.pal.sunHalo, cl.a * 0.55));
        g.addColorStop(1, R.rgba(this.pal.sunHalo, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(cl.x, cl.y, cl.rx, cl.ry, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      const sy = sunY - scrollY * 0.08;
      const haloR = sunR * 3.8;
      const halo = ctx.createRadialGradient(sunX, sy, sunR * 0.45, sunX, sy, haloR);
      halo.addColorStop(0.0, R.rgba(this.pal.sunCore, 0.94));
      halo.addColorStop(0.35, R.rgba(this.pal.sunHalo, 0.44));
      halo.addColorStop(0.75, R.rgba(this.pal.sunHalo, 0.12));
      halo.addColorStop(1.0, R.rgba(this.pal.sunHalo, 0));
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(sunX, sy, haloR, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = this.pal.sunCore;
      ctx.beginPath(); ctx.arc(sunX, sy, sunR, 0, Math.PI * 2); ctx.fill();
    }

    /** Organic asymmetric conifer silhouette (never a sterile symmetric triangle!). */
    drawAsymmetricPine(ctx, x, baseY, h, w, seedIdx = 101, sparse = false) {
      const r = R.makeRng(1000 + seedIdx * 79);
      const lean = (r() - 0.5) * 0.05;
      ctx.fillRect(x - w * 0.055, baseY - h * 0.94, w * 0.11, h * 0.98);

      const boughCount = sparse ? Math.floor(6 + r() * 4) : Math.floor(8 + r() * 5);
      for (let i = 0; i < boughCount; i++) {
        const f = i / (boughCount - 1);
        const by = baseY - h * (0.96 - f * (sparse ? 0.72 : 0.84));
        const bx = x + lean * h * (1 - f);
        const spanL = w * (0.18 + f * 0.82) * (0.65 + r() * 0.65);
        const spanR = w * (0.18 + f * 0.82) * (0.65 + r() * 0.65);
        const droopL = (sparse ? 14 : 10) + r() * 14;
        const droopR = (sparse ? 14 : 10) + r() * 14;
        const thick = (sparse ? 10 : 18) + f * (sparse ? 12 : 20);

        ctx.beginPath();
        ctx.moveTo(bx, by - thick * 0.45);
        ctx.quadraticCurveTo(bx + spanR * 0.55, by + droopR * 0.15, bx + spanR, by + droopR);
        ctx.quadraticCurveTo(bx + spanR * 0.45, by + thick * 0.65, bx, by + thick * 0.4);
        ctx.quadraticCurveTo(bx - spanL * 0.45, by + thick * 0.65, bx - spanL, by + droopL);
        ctx.quadraticCurveTo(bx - spanL * 0.55, by + droopL * 0.15, bx, by - thick * 0.45);
        ctx.closePath();
        ctx.fill();
      }
    }

    /** Generates a deterministic forest array along any ridge curve `y = yFn(x)`. */
    generateForest(count, xMin, xMax, yFn, hMin, hMax, opts = {}) {
      const rng = R.makeRng(opts.seed ?? 201699);
      const wRatio = opts.wRatio ?? 0.33;
      const sparse = opts.sparse ?? false;
      const arr = [];
      for (let i = 0; i < count; i++) {
        const x = R.lerp(xMin, xMax, i / Math.max(1, count - 1)) + (rng() - 0.5) * 32;
        const h = hMin + rng() * (hMax - hMin);
        arr.push({
          x,
          y: yFn(x),
          h,
          w: h * wRatio * (0.72 + rng() * 0.48),
          seed: (opts.seed ?? 200) + i,
          sparse,
        });
      }
      return arr;
    }

    /** Renders a complete parallax mountain ridge + organic pine forest silhouette. */
    drawParallaxRidge(ctx, yFn, color, forest = [], scrollY = 0, parallaxSpeed = 0.5, opts = {}) {
      const stepX = opts.stepX ?? 28;
      ctx.save();
      ctx.translate(opts.shiftX || 0, -scrollY * parallaxSpeed);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-40, this.h + 400);
      for (let x = -40; x <= this.w + 40; x += stepX) {
        ctx.lineTo(x, yFn(x));
      }
      ctx.lineTo(this.w + 40, this.h + 400);
      ctx.closePath();
      ctx.fill();

      for (const pt of forest) {
        this.drawAsymmetricPine(ctx, pt.x, pt.y + (opts.treeSink ?? 16), pt.h, pt.w, pt.seed, pt.sparse);
      }
      ctx.restore();
    }

    /** Horizontal atmospheric mist band separating distant mountain ridges. */
    drawAtmosphericMist(ctx, yCenter, height, mistIdxOrRgb = 0, peakAlpha = 0.34) {
      const rgb = typeof mistIdxOrRgb === "number"
        ? (this.pal.mistRGB[mistIdxOrRgb % this.pal.mistRGB.length])
        : mistIdxOrRgb;
      const g = ctx.createLinearGradient(0, yCenter - height * 0.5, 0, yCenter + height * 0.5);
      g.addColorStop(0.0, `rgba(${rgb}, 0)`);
      g.addColorStop(0.48, `rgba(${rgb}, ${peakAlpha})`);
      g.addColorStop(1.0, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, yCenter - height * 0.5, this.w, height);
    }

    /** Soaring bird silhouette with dynamic flapping wings. */
    drawSoaringBird(ctx, x, y, sc = 0.8, wingAngle = 0, col = null) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      ctx.fillStyle = col || this.pal.layers[2];
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(-9, -6 - wingAngle, -22, 3 + wingAngle * 0.6);
      ctx.quadraticCurveTo(-11, -1 - wingAngle * 0.5, 0, 5);
      ctx.quadraticCurveTo(11, -1 - wingAngle * 0.5, 22, 3 + wingAngle * 0.6);
      ctx.quadraticCurveTo(9, -6 - wingAngle, 0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /** Iconic Firewatch National-Park Swallowtail Ribbon Badge (100% SIL OFL Noto Sans SC). */
    drawRibbonBadge(ctx, cx, cy, w, h, text, opts = {}) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = opts.bg || this.pal.accent;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -h * 0.5); ctx.lineTo(w * 0.5, -h * 0.5);
      ctx.lineTo(w * 0.5 - h * 0.28, 0); ctx.lineTo(w * 0.5, h * 0.5);
      ctx.lineTo(-w * 0.5, h * 0.5); ctx.lineTo(-w * 0.5 + h * 0.28, 0);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = opts.fg || this.pal.inkDark;
      ctx.font = `800 ${opts.fontSize ?? Math.round(h * 0.44)}px ${R.FONTS.sans}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(text, 0, 1);
      ctx.restore();
    }

    /** Material-Native Deep Silhouette Editorial Subtitle Strip (OFL fonts ONLY). */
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

      // Swallowtail National-Park silhouette plaque
      const notch = Math.round(12 * layout.scale);
      ctx.fillStyle = R.rgba(this.pal.inkDark, 0.88);
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx + boxW, by);
      ctx.lineTo(bx + boxW - notch, by + boxH * 0.5); ctx.lineTo(bx + boxW, by + boxH);
      ctx.lineTo(bx, by + boxH); ctx.lineTo(bx + notch, by + boxH * 0.5);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = this.pal.accent;
      ctx.fillRect(bx + notch + 6, by, boxW - (notch + 6) * 2, 3);
      ctx.fillRect(bx + notch + 6, by + boxH - 3, boxW - (notch + 6) * 2, 3);

      ctx.fillStyle = this.pal.textLight;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      lines.forEach((line, idx) => {
        ctx.fillText(line, this.w * 0.5, by + padY + (idx + 0.5) * lineH);
      });
      ctx.restore();
    }
  }

  FirewatchRenderer.PRESETS = PRESETS;
  global.FirewatchRenderer = FirewatchRenderer;
})(typeof window !== "undefined" ? window : globalThis);
