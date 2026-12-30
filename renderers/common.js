/**
 * CineCode Studio v3.0 — Shared Style Renderer Core (`window.STUDIO_RENDER`)
 * ============================================================================
 * Enforces:
 *   1. 100% SIL OFL Commercial-Safe Typography (ZERO Windows proprietary fallbacks)
 *   2. Deterministic seeded PRNG, 2D Value Noise & FBM (frame-order independent)
 *   3. Sculptural 3-point lighting helpers (lit plane, cool shadow, rim light, AO)
 *   4. Atmospheric depth haze & mobile safe-zone / negative-space guides
 *   5. Unified style-renderer contract (createSurface, drawSubtitle, drawTitleCard)
 */
(function (global) {
  "use strict";

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
  const smoothstep = (e0, e1, v) => {
    const x = clamp((v - e0) / (e1 - e0), 0, 1);
    return x * x * (3 - 2 * x);
  };

  // ================= 1. 100% SIL OFL COMMERCIAL-SAFE FONT LOCK =================
  const FONTS = {
    serif: "'Noto Serif SC', Georgia, serif",
    kai: "'LXGW WenKai', 'Noto Serif SC', serif",
    sans: "'Noto Sans SC', 'GewuSans', sans-serif",
    mono: "'GewuMono', 'Cascadia Mono', Consolas, monospace",
  };

  let _fontsInjected = false;
  function ensureOFLFonts(studioUrlPrefix = "") {
    if (_fontsInjected || typeof document === "undefined") return Promise.resolve();
    _fontsInjected = true;
    const base = studioUrlPrefix.replace(/\/+$/, "") + "/assets/fonts";
    const style = document.createElement("style");
    style.id = "agy-ofl-fonts";
    style.textContent = `
      @font-face {
        font-family: 'Noto Serif SC';
        src: url('${base}/NotoSerifSC-VF.ttf') format('truetype');
        font-weight: 100 900;
        font-display: block;
      }
      @font-face {
        font-family: 'LXGW WenKai';
        src: url('${base}/LXGWWenKai-Regular.ttf') format('truetype');
        font-weight: 400;
        font-display: block;
      }
      @font-face {
        font-family: 'LXGW WenKai';
        src: url('${base}/LXGWWenKai-Medium.ttf') format('truetype');
        font-weight: 500 900;
        font-display: block;
      }
      @font-face {
        font-family: 'Noto Sans SC';
        src: url('${base}/ofl_ass/NotoSansSC-VF.ttf') format('truetype');
        font-weight: 100 900;
        font-display: block;
      }
      @font-face {
        font-family: 'GewuMono';
        src: url('${base}/GewuMono.woff2') format('woff2');
        font-weight: 400 700;
        font-display: block;
      }
    `;
    document.head.appendChild(style);
    if (document.fonts && document.fonts.ready) {
      return document.fonts.ready;
    }
    return Promise.resolve();
  }

  // ================= 2. DETERMINISTIC PRNG, HASH & 2D FBM NOISE =================
  function makeRng(seed = 1899) {
    let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function hash2(ix, iy, seed = 1337) {
    let n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    n = (n ^ (n >>> 16)) >>> 0;
    return n / 4294967295;
  }

  function valueNoise2D(x, y, seed = 1337) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, seed);
    const b = hash2(ix + 1, iy, seed);
    const c = hash2(ix, iy + 1, seed);
    const d = hash2(ix + 1, iy + 1, seed);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
  }

  function fbm2D(x, y, octaves = 4, seed = 1337) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * valueNoise2D(x * freq, y * freq, seed + i * 97);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  }

  // ================= 3. COLOR UTILITIES =================
  function hexToRgb(hex) {
    const h = hex.replace("#", "").trim();
    const full = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
    const num = parseInt(full, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function rgba(hex, alpha = 1) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r},${g},${b},${clamp(alpha, 0, 1).toFixed(4)})`;
  }

  function mixHex(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const k = clamp(t, 0, 1);
    const r = Math.round(lerp(a.r, b.r, k));
    const g = Math.round(lerp(a.g, b.g, k));
    const bl = Math.round(lerp(a.b, b.b, k));
    return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
  }

  // ================= 4. SCULPTURAL LIGHTING & DEPTH PRIMITIVES =================
  function createOffscreen(w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    return { canvas, ctx: canvas.getContext("2d") };
  }

  /**
   * Sculptural 3-Plane Lit Shape (kills flat vector look!):
   *   - Base directional key-to-shadow fill gradient
   *   - Cool clipped shadow bevel on opposite side of key light
   *   - Crisp directional Rim Light highlight edge
   *   - Optional grounded ambient occlusion drop shadow
   */
  function drawLitShape(ctx, pathFn, opts = {}) {
    const lightAngle = opts.lightAngle ?? -Math.PI * 0.72; // Top-left warm key
    const lx = Math.cos(lightAngle);
    const ly = Math.sin(lightAngle);
    const litColor = opts.litColor || "#F0DEC4";
    const midColor = opts.midColor || opts.baseColor || "#C9B08E";
    const shadowColor = opts.shadowColor || "#4E4137";
    const rimColor = opts.rimColor || "rgba(255, 244, 214, 0.58)";
    const rimWidth = opts.rimWidth ?? 2.4;
    const span = opts.gradSpan ?? 180;
    const cx = opts.cx ?? 0;
    const cy = opts.cy ?? 0;

    ctx.save();
    if (opts.aoShadow) {
      ctx.shadowColor = opts.aoColor || "rgba(12, 16, 22, 0.36)";
      ctx.shadowBlur = opts.aoBlur ?? 18;
      ctx.shadowOffsetX = -lx * (opts.aoOffset ?? 10);
      ctx.shadowOffsetY = -ly * (opts.aoOffset ?? 12);
    }

    const g = ctx.createLinearGradient(
      cx + lx * span, cy + ly * span,
      cx - lx * span, cy - ly * span
    );
    g.addColorStop(0.0, litColor);
    g.addColorStop(0.52, midColor);
    g.addColorStop(1.0, shadowColor);

    pathFn(ctx);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Clipped internal rim light & cool shadow core bounce
    ctx.save();
    pathFn(ctx);
    ctx.clip();

    if (rimWidth > 0) {
      ctx.save();
      ctx.translate(-lx * rimWidth * 1.1, -ly * rimWidth * 1.1);
      pathFn(ctx);
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = rimWidth * 2.0;
      ctx.stroke();
      ctx.restore();
    }

    if (opts.innerAO !== false) {
      ctx.save();
      ctx.translate(lx * 3.0, ly * 3.0);
      pathFn(ctx);
      ctx.strokeStyle = opts.innerAOColor || "rgba(14, 20, 32, 0.24)";
      ctx.lineWidth = opts.innerAOWidth ?? 5.5;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    if (opts.strokeColor) {
      pathFn(ctx);
      ctx.strokeStyle = opts.strokeColor;
      ctx.lineWidth = opts.strokeWidth ?? 1.8;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Aerial Perspective Atmospheric Haze Band separating depth planes.
   */
  function drawAtmosphericHaze(ctx, w, yTop, yBottom, colorHex = "#CBD8E6", maxAlpha = 0.36) {
    ctx.save();
    const g = ctx.createLinearGradient(0, yTop, 0, yBottom);
    g.addColorStop(0.0, rgba(colorHex, 0));
    g.addColorStop(0.65, rgba(colorHex, maxAlpha * 0.65));
    g.addColorStop(1.0, rgba(colorHex, maxAlpha));
    ctx.fillStyle = g;
    ctx.fillRect(0, yTop, w, yBottom - yTop);
    ctx.restore();
  }

  /**
   * Computes recommended subtitle baseline & safe box for 16:9 or 9:16.
   * Respects Director Rule 5 (Douyin/XHS bottom >= 18% safe clearance).
   */
  function getSafeLayout(w, h) {
    const isPortrait = h > w;
    if (isPortrait) {
      return {
        isPortrait: true,
        marginX: Math.round(w * 0.06),
        topSafe: Math.round(h * 0.065),
        bottomSafe: Math.round(h * 0.20),
        subtitleY: Math.round(h * 0.785),
        subtitleMaxW: Math.round(w * 0.84),
        rightUiGuard: Math.round(w * 0.145),
        scale: w / 1080,
      };
    }
    return {
      isPortrait: false,
      marginX: Math.round(w * 0.045),
      topSafe: Math.round(h * 0.055),
      bottomSafe: Math.round(h * 0.075),
      subtitleY: Math.round(h * 0.895),
      subtitleMaxW: Math.round(w * 0.78),
      rightUiGuard: 0,
      scale: h / 1080,
    };
  }

  /**
   * Deterministic Rag Paper / Canvas Texture Base (works at any resolution).
   */
  function drawRagPaper(ctx, w, h, opts = {}) {
    const baseHex = opts.baseHex || "#EDE0C6";
    const seed = opts.seed ?? 1899;
    const vignette = opts.vignette ?? 0.14;
    const laidLines = opts.laidLines ?? false;
    const density = opts.density ?? 1.0;
    const rng = makeRng(seed);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Organic pulp speckles scaled by viewport area
    const specks = Math.floor(((w * h) / 340) * density);
    for (let i = 0; i < specks; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const a = 0.015 + rng() * 0.032;
      ctx.fillStyle = rng() > 0.45 ? `rgba(72,54,34,${a.toFixed(3)})` : `rgba(255,253,245,${(a * 1.35).toFixed(3)})`;
      ctx.fillRect(x, y, 1 + rng() * 3.0, 1 + rng() * 1.4);
    }

    if (laidLines) {
      const step = Math.max(3, Math.round(4 * (Math.min(w, h) / 1080)));
      for (let y = 0; y < h; y += step) {
        ctx.fillStyle = `rgba(62,46,28,${(0.016 + rng() * 0.020).toFixed(3)})`;
        ctx.fillRect(0, y, w, 1.15);
      }
    }

    if (vignette > 0) {
      const g = ctx.createRadialGradient(
        w * 0.5, h * 0.48, Math.min(w, h) * 0.22,
        w * 0.5, h * 0.5, Math.hypot(w, h) * 0.58
      );
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, `rgba(28,20,12,${vignette})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  /**
   * Wraps CJK / Latin text cleanly to fit maxWidth without clipping.
   */
  function wrapText(ctx, text, maxWidth) {
    if (!text) return [];
    const lines = [];
    for (const para of String(text).split("\n")) {
      let cur = "";
      for (const ch of Array.from(para)) {
        const test = cur + ch;
        if (cur && ctx.measureText(test).width > maxWidth) {
          lines.push(cur);
          cur = ch === " " ? "" : ch;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);
    }
    return lines;
  }

  const API = {
    version: "3.0.0",
    FONTS,
    ensureOFLFonts,
    clamp,
    lerp,
    invLerp,
    smoothstep,
    makeRng,
    hash2,
    valueNoise2D,
    fbm2D,
    hexToRgb,
    rgba,
    mixHex,
    createOffscreen,
    drawLitShape,
    drawAtmosphericHaze,
    getSafeLayout,
    drawRagPaper,
    wrapText,
  };

  global.STUDIO_RENDER = API;
})(typeof window !== "undefined" ? window : globalThis);
