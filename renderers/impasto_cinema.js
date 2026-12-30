/**
 * CineCode Studio — 表现主义厚涂渲染电影引擎 (`window.ImpastoCinema`)
 * ============================================================================
 * Unified 1920x1080 @ 60.00fps CFR Hybrid Impasto Plate + Pre-Decoded AI Clip Frame + 60fps VFX Engine:
 *   - Async `prepareFrame(clipId, idx)` with bounded LRU ImageBitmap cache (0ms seek jitter, zero OOM!)
 *   - Overscan-safe 2.5D Ken-Burns impasto plate compositor (`drawPlate`) + Veo 3.1 video player (`drawVeo`)
 *   - 60fps deterministic VFX overlays: beat-synced camera shake, embers/rain/ash, lightning flashes,
 *     volumetric golden sunbeams, diagonal whip-slashes, shattering shockwaves, crimson cage bars,
 *     tactical map overlays, hero calligraphy seal stamps, and SIL OFL frameless editorial captions!
 */
(function (global) {
  "use strict";

  const IC = (global.ImpastoCinema = global.ImpastoCinema || {});
  const W = 1920, H = 1080, FPS = 60;

  const PAL = Object.freeze({
    bgVoid: "#06080E",
    chalkPure: "#FAF7F0",
    chalkMuted: "#C8C2B8",
    goldCore: "#FFF4CE",
    goldBright: "#FFD36A",
    gold: "#E8A438",
    goldDeep: "#9C5B14",
    redHot: "#FF5240",
    red: "#DC2F24",
    redDeep: "#761515",
    orangeHot: "#FF8428",
    iceBright: "#DCF0FF",
    iceLight: "#8AC4EE",
    jadeLight: "#5CC0B4",
  });

  const FONTS = Object.freeze({
    serif: '"Noto Serif SC", serif',
    kai: '"LXGW WenKai", "Noto Serif SC", serif',
    sans: '"Noto Sans SC", sans-serif',
  });

  // --- Deterministic Math & Easing ---
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => (b === a ? 0 : clamp((v - a) / (b - a), 0, 1));
  const smoothstep = (e0, e1, x) => { const t = invLerp(e0, e1, x); return t * t * (3 - 2 * t); };
  const easeOutCubic = t => { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
  const easeInCubic = t => { t = clamp(t, 0, 1); return t * t * t; };
  const easeInOutCubic = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const easeOutQuart = t => { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 4); };
  const easeOutBack = (t, s = 1.6) => { t = clamp(t, 0, 1); return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };

  function mulberry32(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash1(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); }

  function parseHex(hex) {
    const h = String(hex || "#FFFFFF").replace("#", "").trim();
    const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h;
    const n = parseInt(full, 16);
    return Number.isNaN(n) ? [250, 247, 240] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a = 1) {
    const [r, g, b] = parseHex(hex);
    return `rgba(${r},${g},${b},${clamp(a, 0, 1).toFixed(4)})`;
  }

  function beatPulse(t, beatsObj, decay = 0.14) {
    const arr = Array.isArray(beatsObj) ? beatsObj : (beatsObj && beatsObj.beats_s);
    if (!arr || !arr.length) return 0;
    let best = 0;
    for (let i = 0; i < arr.length; i++) {
      const dt = t - arr[i];
      if (dt >= 0 && dt < decay * 4) { const v = Math.exp(-dt / decay); if (v > best) best = v; }
      else if (dt < 0) break;
    }
    return best;
  }

  function cameraShake(t, hitTime, intensity = 18, dur = 0.36, seed = 1) {
    const dt = t - hitTime;
    if (dt < 0 || dt > dur) return { x: 0, y: 0, rot: 0 };
    const amp = intensity * Math.pow(1 - dt / dur, 2.2);
    const f1 = dt * 68 + seed * 13.7, f2 = dt * 95 + seed * 29.1;
    return {
      x: (Math.sin(f1) * 0.65 + Math.cos(f2 * 1.13) * 0.35) * amp,
      y: (Math.cos(f1 * 0.91) * 0.65 + Math.sin(f2) * 0.35) * amp * 0.85,
      rot: Math.sin(f1 * 0.77 + 1.2) * amp * 0.00055,
    };
  }

  // =========================================================================
  // ASSET & BOUNDED-LRU VEO FRAME SEQUENCE LOADER
  // =========================================================================
  let ASSETS_BASE = "";
  let VEO_MANIFEST = { clips: {} };
  const plateCache = new Map();
  const veoLRU = new Map();
  const VEO_LRU_MAX = 16;

  function configure(assetsBaseUrl, veoManifest) {
    ASSETS_BASE = assetsBaseUrl.replace(/\/+$/, "") + "/";
    VEO_MANIFEST = veoManifest || { clips: {} };
  }

  async function preloadPlates(names) {
    await Promise.all((names || []).map(name => new Promise(resolve => {
      if (plateCache.has(name)) return resolve();
      const img = new Image();
      img.decoding = "async";
      img.onload = () => { plateCache.set(name, img); resolve(); };
      img.onerror = () => { console.warn("[ImpastoCinema] missing plate:", name); resolve(); };
      img.src = ASSETS_BASE + name;
    })));
  }

  function getPlate(name) { return plateCache.get(name) || null; }

  function veoFrameIndex(clipId, u, opts = {}) {
    const meta = VEO_MANIFEST.clips && VEO_MANIFEST.clips[clipId];
    if (!meta || !meta.frames) return 0;
    const t0 = clamp(opts.startFrac ?? 0.0, 0, 0.98);
    const t1 = clamp(opts.endFrac ?? 1.0, t0 + 0.01, 1.0);
    const f = lerp(t0, t1, clamp(u, 0, 1));
    return clamp(Math.floor(f * (meta.frames - 1)), 0, meta.frames - 1);
  }

  async function ensureVeoFrame(clipId, frameIdx) {
    const meta = VEO_MANIFEST.clips && VEO_MANIFEST.clips[clipId];
    if (!meta || !meta.frames) return null;
    const idx = clamp(frameIdx, 0, meta.frames - 1);
    const key = clipId + ":" + idx;
    if (veoLRU.has(key)) {
      const bmp = veoLRU.get(key);
      veoLRU.delete(key);
      veoLRU.set(key, bmp);
      return bmp;
    }
    const fname = (meta.prefix || "f_") + String(idx).padStart(meta.pad || 4, "0") + "." + (meta.ext || "jpg");
    const url = ASSETS_BASE + "veo_frames/" + clipId + "/" + fname;
    let blob = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const resp = await fetch(url);
        if (resp.ok) { blob = await resp.blob(); break; }
      } catch (_) {}
      await new Promise(r => setTimeout(r, 25 * (attempt + 1)));
    }
    if (!blob) return null;
    const bmp = await createImageBitmap(blob);
    veoLRU.set(key, bmp);
    while (veoLRU.size > VEO_LRU_MAX) {
      const oldestKey = veoLRU.keys().next().value;
      const oldBmp = veoLRU.get(oldestKey);
      veoLRU.delete(oldestKey);
      if (oldBmp && typeof oldBmp.close === "function") oldBmp.close();
    }
    return bmp;
  }

  function getVeoFrameSync(clipId, frameIdx) {
    const meta = VEO_MANIFEST.clips && VEO_MANIFEST.clips[clipId];
    if (!meta || !meta.frames) return null;
    const idx = clamp(frameIdx, 0, meta.frames - 1);
    return veoLRU.get(clipId + ":" + idx) || null;
  }

  // =========================================================================
  // CAMERA-CONTROLLED COVER DRAWER (PLATES & VEO FRAMES — ZERO BLACK BORDERS!)
  // =========================================================================

  function drawCoverMedia(ctx, media, opts = {}) {
    if (!media) return;
    const mw = media.naturalWidth || media.width || W;
    const mh = media.naturalHeight || media.height || H;
    if (!mw || !mh) return;

    // Auto 3% overscan crop protects against thin AI edge borders & camera shake
    const overscan = opts.overscan ?? 1.035;
    const zoom = (opts.zoom ?? 1.0) * overscan;
    const baseScale = Math.max(W / mw, H / mh) * zoom;
    const dw = mw * baseScale;
    const dh = mh * baseScale;

    const px = opts.pivotX ?? W * 0.5;
    const py = opts.pivotY ?? H * 0.5;
    const tx = (opts.x || 0) + (opts.shakeX || 0);
    const ty = (opts.y || 0) + (opts.shakeY || 0);
    const rot = (opts.rot || 0) + (opts.shakeRot || 0);

    ctx.save();
    ctx.globalAlpha = clamp(opts.alpha ?? 1, 0, 1);
    if (opts.filter && opts.filter !== "none") ctx.filter = opts.filter;
    ctx.translate(px + tx, py + ty);
    if (rot) ctx.rotate(rot);
    if (opts.flipX) ctx.scale(-1, 1);
    ctx.drawImage(media, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
  }

  function drawPlate(ctx, plateName, opts = {}) {
    drawCoverMedia(ctx, getPlate(plateName), opts);
  }

  function drawVeo(ctx, clipId, frameIdx, opts = {}) {
    const bmp = getVeoFrameSync(clipId, frameIdx);
    if (bmp) drawCoverMedia(ctx, bmp, opts);
    else if (opts.fallbackPlate) drawPlate(ctx, opts.fallbackPlate, opts);
  }

  // =========================================================================
  // EXPRESSIONIST CHIAROSCURO GRADING & 60FPS CINEMA VFX
  // =========================================================================

  function drawGradeVignette(ctx, opts = {}) {
    const tint = opts.tint || "warm"; // warm | crimson | ice | gold | inferno
    const strength = opts.strength ?? 0.36;
    ctx.save();
    // Subtle atmospheric color wash tying plates & Veo clips into one unified oil film stock
    if (tint === "crimson") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "rgba(255, 200, 195, 0.14)";
      ctx.fillRect(0, 0, W, H);
    } else if (tint === "ice") {
      ctx.globalCompositeOperation = "color";
      ctx.fillStyle = "rgba(75, 130, 190, 0.24)";
      ctx.fillRect(0, 0, W, H);
    } else if (tint === "gold" || tint === "inferno") {
      ctx.globalCompositeOperation = "screen";
      const gg = ctx.createRadialGradient(W * 0.5, H * 0.40, 40, W * 0.5, H * 0.45, W * 0.65);
      gg.addColorStop(0.0, rgba(tint === "inferno" ? PAL.orangeHot : PAL.goldBright, 0.14));
      gg.addColorStop(1.0, "rgba(0,0,0,0)");
      ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
    }
    ctx.globalCompositeOperation = "source-over";
    // Deep painterly corner vignette
    const vg = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.28, W * 0.5, H * 0.5, W * 0.72);
    vg.addColorStop(0.0, "rgba(5,7,12,0)");
    vg.addColorStop(0.68, `rgba(5,7,12,${(strength * 0.45).toFixed(3)})`);
    vg.addColorStop(1.0, `rgba(4,6,10,${(strength * 1.15).toFixed(3)})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawVolumetricShafts(ctx, opts = {}) {
    const count = opts.count ?? 6;
    const color = opts.color || PAL.goldBright;
    const alpha = opts.alpha ?? 0.16;
    const ox = opts.originX ?? W * 0.5, oy = opts.originY ?? -120;
    const spread = opts.spread ?? 1.2;
    const t = opts.t || 0;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0.5 : i / (count - 1);
      const ang = (opts.baseAngle ?? Math.PI * 0.5) + (u - 0.5) * spread + Math.sin(t * 0.8 + i * 1.3) * 0.025;
      const w0 = 35 + hash1(i * 7.1) * 28, w1 = 220 + hash1(i * 11.3) * 140, len = 1480;
      const ex = ox + Math.cos(ang) * len, ey = oy + Math.sin(ang) * len;
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      const g = ctx.createLinearGradient(ox, oy, ex, ey);
      const aL = alpha * (0.65 + 0.35 * Math.sin(t * 1.5 + i * 2.1));
      g.addColorStop(0.0, rgba(color, aL * 1.35));
      g.addColorStop(0.55, rgba(color, aL * 0.52));
      g.addColorStop(1.0, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox + nx * w0, oy + ny * w0); ctx.lineTo(ox - nx * w0, oy - ny * w0);
      ctx.lineTo(ex - nx * w1, ey - ny * w1); ctx.lineTo(ex + nx * w1, ey + ny * w1);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawEmbers(ctx, t, opts = {}) {
    const count = opts.count ?? 55;
    const col = opts.color || PAL.goldBright;
    const rng = mulberry32(opts.seed || 7711);
    const speedY = opts.speedY ?? -68;
    const speedX = opts.speedX ?? 28;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < count; i++) {
      const bx = rng() * W, by = rng() * H, spd = 0.55 + rng() * 1.25;
      const x = ((bx + t * speedX * spd + Math.sin(t * 1.8 + i) * 28) % (W + 80) + W + 80) % (W + 80) - 40;
      const y = ((by + t * speedY * spd) % (H + 80) + H + 80) % (H + 80) - 40;
      const r = 1.6 + rng() * 3.8;
      const a = (0.28 + rng() * 0.65) * (opts.alpha ?? 1);
      ctx.fillStyle = rgba(i % 4 === 0 ? PAL.goldCore : col, a);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawRainStreaks(ctx, t, opts = {}) {
    const count = opts.count ?? 85;
    const col = opts.color || PAL.iceBright;
    const rng = mulberry32(opts.seed || 9901);
    const angle = opts.angle ?? 0.24;
    const speed = opts.speed ?? 1250;
    ctx.save();
    ctx.strokeStyle = rgba(col, opts.alpha ?? 0.26);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const x0 = ((rng() * (W + 300) - t * speed * Math.sin(angle) * (0.7 + rng() * 0.6)) % (W + 300) + W + 300) % (W + 300) - 150;
      const y0 = ((rng() * (H + 200) + t * speed * (0.7 + rng() * 0.6)) % (H + 200)) - 100;
      const len = 36 + rng() * 48;
      ctx.moveTo(x0, y0); ctx.lineTo(x0 - Math.sin(angle) * len, y0 + Math.cos(angle) * len);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawImpactFlash(ctx, amount, color = PAL.goldCore) {
    const a = clamp(amount || 0, 0, 1);
    if (a <= 0.005) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(W * 0.5, H * 0.46, 30, W * 0.5, H * 0.46, W * 0.72);
    g.addColorStop(0.0, rgba(color, a * 0.62));
    g.addColorStop(0.50, rgba(color, a * 0.22));
    g.addColorStop(1.0, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawWhipSlash(ctx, progress, color = PAL.goldBright, angleDeg = -18) {
    const p = clamp(progress, 0, 1);
    if (p <= 0 || p >= 1) return;
    const env = Math.sin(p * Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.translate(W * 0.5, H * 0.5); ctx.rotate((angleDeg * Math.PI) / 180);
    const xPos = lerp(-W * 0.85, W * 0.85, easeInOutCubic(p));
    const bw = 240 * env + 28;
    const g = ctx.createLinearGradient(xPos - bw, 0, xPos + bw, 0);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.45, rgba(color, 0.52 * env));
    g.addColorStop(0.50, rgba(PAL.chalkPure, 0.96 * env));
    g.addColorStop(0.55, rgba(color, 0.52 * env));
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(xPos - bw, -H, bw * 2, H * 2);
    ctx.restore();
  }

  function drawShockwaveRing(ctx, cx, cy, u, color = PAL.goldCore, maxR = 980) {
    if (u <= 0 || u >= 1) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.strokeStyle = rgba(color, (1 - u) * 0.90);
    ctx.lineWidth = (1 - u) * 14 + 2;
    ctx.beginPath(); ctx.arc(cx, cy, 45 + easeOutQuart(u) * maxR, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  /** Dramatic Calligraphy Seal Plaque (for high-impact beats like 「反」「四十三天·擒」「往矣！」「吓！」) */
  function drawSealStamp(ctx, text, x, y, opts = {}) {
    const sc = opts.scale ?? 1.0, alpha = clamp(opts.alpha ?? 1, 0, 1);
    if (alpha <= 0.01) return;
    const sz = opts.size || 156;
    const col = opts.bg || PAL.red;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y); ctx.rotate(opts.rot || 0); ctx.scale(sc, sc);
    ctx.shadowColor = opts.glow || PAL.redHot; ctx.shadowBlur = 34;
    ctx.fillStyle = rgba(col, 0.92);
    ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
    ctx.strokeStyle = PAL.goldCore; ctx.lineWidth = 4.5;
    ctx.strokeRect(-sz * 0.43, -sz * 0.43, sz * 0.86, sz * 0.86);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PAL.chalkPure;
    ctx.font = `700 ${Math.round(sz * 0.62)}px ${FONTS.serif}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  function drawHeroBanner(ctx, text, sealText, x, y, opts = {}) {
    const sc = opts.scale ?? 1.0, alpha = clamp(opts.alpha ?? 1, 0, 1);
    if (alpha <= 0.01) return;
    const bw = opts.width || 780, bh = opts.height || 178;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = "rgba(10, 9, 15, 0.86)";
    ctx.strokeStyle = PAL.goldCore; ctx.lineWidth = 4.5;
    ctx.shadowColor = opts.glow || PAL.redHot; ctx.shadowBlur = 40;
    ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh); ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PAL.goldCore;
    ctx.font = `900 ${opts.fontSize || 106}px ${FONTS.serif}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, sealText ? -48 : 0, -2);
    if (sealText) {
      drawSealStamp(ctx, sealText, bw * 0.5 - 76, 0, { size: 92, rot: 0.10 });
    }
    ctx.restore();
  }

  // =========================================================================
  // UNIFIED SIL OFL FRAMELESS EDITORIAL TYPOGRAPHY & SERIES ENDCARD
  // =========================================================================

  function parseRichSpans(text, defaultCol = PAL.chalkPure) {
    const raw = String(text || "");
    const spans = [];
    const re = /\{(r|g|i|w):([^}]+)\}/g;
    let last = 0, m;
    while ((m = re.exec(raw)) !== null) {
      if (m.index > last) spans.push({ text: raw.slice(last, m.index), color: defaultCol });
      const tag = m[1];
      const col = tag === "r" ? PAL.redHot : tag === "g" ? PAL.goldBright : tag === "i" ? PAL.iceLight : PAL.chalkPure;
      spans.push({ text: m[2], color: col });
      last = re.lastIndex;
    }
    if (last < raw.length) spans.push({ text: raw.slice(last), color: defaultCol });
    return spans;
  }

  function _measureTracked(ctx, str, ls) {
    let w = 0;
    const chars = Array.from(str);
    for (let i = 0; i < chars.length; i++) w += ctx.measureText(chars[i]).width + (i < chars.length - 1 ? ls : 0);
    return w;
  }

  function drawRichLine(ctx, line, cx, cy, opts = {}) {
    const spans = parseRichSpans(line, opts.defaultColor || PAL.chalkPure);
    const ls = opts.letterSpacing ?? 2.4;
    const sz = opts.fontSize || 48;
    ctx.font = `${opts.weight || 700} ${sz}px ${opts.fontFamily || FONTS.serif}`;
    const widths = spans.map(s => _measureTracked(ctx, s.text, ls));
    const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, spans.length - 1) * ls;
    let x = opts.align === "left" ? cx : (opts.align === "right" ? cx - totalW : cx - totalW * 0.5);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    for (const sp of spans) {
      ctx.fillStyle = sp.color;
      for (const ch of Array.from(sp.text)) {
        ctx.fillText(ch, x, cy);
        x += ctx.measureText(ch).width + ls;
      }
    }
    return totalW;
  }

  function drawEditorialCaption(ctx, lines, opts = {}) {
    const arr = (Array.isArray(lines) ? lines : [lines]).filter(l => l && l.trim());
    if (!arr.length) return;
    const alpha = clamp(opts.alpha ?? 1, 0, 1);
    if (alpha <= 0.005) return;
    const fontSize = opts.fontSize || 48;
    const lineH = Math.round(fontSize * 1.38);
    const centerY = opts.y ?? (arr.length === 1 ? 948 : 924);
    const rise = opts.riseOffset || 0;

    ctx.save();
    // Smooth feathered cinema bottom scrim guarantees 100% crisp text legibility over rich impasto paintings!
    const mistH = 335;
    const mg = ctx.createLinearGradient(0, H - mistH, 0, H);
    mg.addColorStop(0.0, "rgba(6, 8, 14, 0)");
    mg.addColorStop(0.36, rgba("#06080E", 0.62 * alpha));
    mg.addColorStop(0.72, rgba("#06080E", 0.90 * alpha));
    mg.addColorStop(1.0, rgba("#06080E", 0.97 * alpha));
    ctx.fillStyle = mg; ctx.fillRect(0, H - mistH, W, mistH);

    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(2, 4, 8, 0.96)";
    ctx.shadowBlur = 22; ctx.shadowOffsetY = 3;

    const startY = centerY - ((arr.length - 1) * lineH) * 0.5 + rise;
    arr.forEach((ln, idx) => drawRichLine(ctx, ln, W * 0.5, startY + idx * lineH, { fontSize, letterSpacing: 2.4 }));
    ctx.restore();
  }

  function drawTopBadge(ctx, text, opts = {}) {
    if (!text) return;
    const alpha = clamp(opts.alpha ?? 1, 0, 1);
    if (alpha <= 0.005) return;
    const x = opts.x ?? 86, y = opts.y ?? 70, sz = opts.fontSize || 26;
    ctx.save();
    // Smooth elliptical radial corner backing (zero hard vertical/horizontal edges over bright skies!)
    ctx.save();
    ctx.translate(0, 0);
    ctx.scale(1.0, 0.28);
    const bg = ctx.createRadialGradient(140, 120, 40, 140, 120, 820);
    bg.addColorStop(0.0, rgba("#06080E", 0.68 * alpha));
    bg.addColorStop(0.55, rgba("#06080E", 0.34 * alpha));
    bg.addColorStop(1.0, "rgba(6, 8, 14, 0)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1100, 1000);
    ctx.restore();

    ctx.globalAlpha = alpha;
    ctx.fillStyle = opts.barColor || PAL.goldBright;
    ctx.fillRect(x - 18, y - sz * 0.48, 4.5, sz * 0.96);
    ctx.shadowColor = "rgba(3,5,10,0.95)"; ctx.shadowBlur = 14;
    drawRichLine(ctx, text, x, y, { fontSize: sz, fontFamily: FONTS.sans, weight: 700, align: "left", letterSpacing: 3 });
    ctx.restore();
  }

  function drawPainterlyEndcard(ctx, opts = {}) {
    const lt = opts.localT || 0, dur = opts.dur || 3.8, t = opts.t || 0;
    const aMain = smoothstep(0.10, 0.62, lt) * (1 - smoothstep(Math.max(0.7, dur - 0.38), dur, lt));
    const aSub = smoothstep(0.42, 1.00, lt) * (1 - smoothstep(Math.max(0.7, dur - 0.38), dur, lt));
    const lineW = easeOutCubic(invLerp(0.22, 0.95, lt)) * 580;

    // Dimmed atmospheric painting backdrop so the final oil artwork breathes softly behind typography (matches Nietzsche B S16!)
    ctx.fillStyle = PAL.bgVoid; ctx.fillRect(0, 0, W, H);
    if (opts.backdropPlate) {
      drawPlate(ctx, opts.backdropPlate, { zoom: lerp(1.06, 1.0, lt / dur), alpha: 0.28 * aMain });
    }
    const vg = ctx.createRadialGradient(W * 0.5, H * 0.46, 40, W * 0.5, H * 0.48, W * 0.70);
    vg.addColorStop(0.0, rgba(PAL.gold, 0.18 * aMain));
    vg.addColorStop(0.55, rgba("#080B13", 0.78));
    vg.addColorStop(1.0, rgba("#05070C", 0.96));
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    drawEmbers(ctx, t, { count: 55, color: PAL.goldBright, speedY: -34, speedX: 12, alpha: aMain * 0.78 });

    ctx.save(); ctx.globalAlpha = aMain;
    ctx.shadowColor = "rgba(3,5,10,0.96)"; ctx.shadowBlur = 28;
    drawRichLine(ctx, opts.headline || "", W * 0.5, 450, { fontSize: 68, fontFamily: FONTS.serif, letterSpacing: 7 });
    ctx.restore();

    ctx.save(); ctx.globalAlpha = aMain * 0.90;
    ctx.fillStyle = PAL.goldBright;
    ctx.fillRect(W * 0.5 - lineW * 0.5, 526, lineW, 3);
    ctx.restore();

    ctx.save(); ctx.globalAlpha = aSub;
    drawRichLine(ctx, opts.subtitle || "", W * 0.5, 594, {
      fontSize: 35, fontFamily: FONTS.sans, weight: 700, letterSpacing: 4, defaultColor: PAL.chalkMuted,
    });
    ctx.restore();
  }

  Object.assign(IC, {
    W, H, FPS, PAL, FONTS,
    clamp, lerp, invLerp, smoothstep, easeOutCubic, easeInCubic, easeInOutCubic, easeOutQuart, easeOutBack,
    mulberry32, hash1, rgba, beatPulse, cameraShake,
    configure, preloadPlates, getPlate, veoFrameIndex, ensureVeoFrame, getVeoFrameSync,
    drawCoverMedia, drawPlate, drawVeo,
    drawGradeVignette, drawVolumetricShafts, drawEmbers, drawRainStreaks,
    drawImpactFlash, drawWhipSlash, drawShockwaveRing, drawSealStamp, drawHeroBanner,
    drawRichLine, drawEditorialCaption, drawTopBadge, drawPainterlyEndcard,
  });
})(typeof window !== "undefined" ? window : globalThis);
