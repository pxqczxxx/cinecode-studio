/**
 * Antigravity Studio v3.0 — Style #09: 1980s Retro-Future Vaporwave & Sunset Neon SDK (`window.VaporwaveRenderer`)
 * ================================================================================================================
 * Designed for BOTH Style Lab #09 certification (9:16 / 16:9) AND narrative illustrated PV / 手书 production.
 * Aesthetic Grammar (Hiroshi Nagai City-Pop × Syd Mead Retro-Future × Outrun Synthwave × Analog VHS/CRT):
 *   1. Deep Velvet Twilight-to-Molten Sunset Stratosphere (never harsh pure black or garish CSS neon)
 *   2. Sculpted 1980s airbrush twilight stratus clouds (lit golden-coral underbellies, cool plum crowns)
 *   3. Iconic sliced solar disc with exponential atmospheric horizon refraction & warm optical corona
 *   4. Split-lit faceted twilight mountains + distant 1980s Art-Deco coastal megalopolis + gliding monorail
 *   5. Mathematically exact 3D-projected perspective synthwave grid (z -> 1/z) + wet reflective coastal highway
 *   6. Organic curved coastal palm silhouettes with wind-swayed fronds & magenta-gold sunset rim light
 *   7. Sculpted 1980s wedge sports coupe with metallic sky reflections, rear louvers & wet-road taillight bloom
 *   8. Material-native 1980s VCR OSD, chrome-beveled typography & CRT/Cassette subtitle plates (100% SIL OFL fonts)
 */
(function (global) {
  "use strict";

  const R = global.STUDIO_RENDER;
  if (!R) throw new Error("VaporwaveRenderer requires studio/renderers/common.js loaded first.");

  const PRESETS = {
    sunset_neon: {
      skyStops: [
        [0.00, "#08041B"],
        [0.20, "#1A0A3A"],
        [0.44, "#4A145A"],
        [0.68, "#A6256C"],
        [0.85, "#EB595F"],
        [0.95, "#FFA947"],
        [1.00, "#FFE5A0"],
      ],
      sunStops: [
        [0.00, "#FFFBD6"],
        [0.32, "#FFD264"],
        [0.64, "#FF6A5C"],
        [0.88, "#E32279"],
        [1.00, "#9E126B"],
      ],
      sunGlow: "#FF7868",
      cloudTop: "#2A1248",
      cloudMid: "#7A2566",
      cloudLit: "#FFBC73",
      mtnLit: "#5B1E66",
      mtnShadow: "#140729",
      mtnRim: "#FF7C8B",
      cityDark: "#100624",
      citySide: "#25114A",
      cityRim: "#F66C9C",
      cyan: "#3CF2FF",
      magenta: "#FF2E93",
      gold: "#FFD475",
      coral: "#FF5C6C",
      groundDeep: "#0B041D",
      groundHorizon: "#2A0B46",
      roadBase: "#120826",
      roadEdge: "#3CF2FF",
      palmFill: "#110523",
      palmRim: "#FF847A",
      textCream: "#FFF5E6",
      textLilac: "#D6B8F2",
    },
    midnight_outrun: {
      skyStops: [
        [0.00, "#050414"],
        [0.25, "#11092E"],
        [0.52, "#2D1052"],
        [0.76, "#7A1966"],
        [0.92, "#D63472"],
        [1.00, "#FF8A6B"],
      ],
      sunStops: [
        [0.00, "#FFF4CC"],
        [0.36, "#FFAE52"],
        [0.70, "#FF3E78"],
        [1.00, "#92146E"],
      ],
      sunGlow: "#FF4284",
      cloudTop: "#1B0C38",
      cloudMid: "#571A59",
      cloudLit: "#FF9278",
      mtnLit: "#421658",
      mtnShadow: "#0C051F",
      mtnRim: "#42F2FF",
      cityDark: "#0A0419",
      citySide: "#1B0D3C",
      cityRim: "#42F2FF",
      cyan: "#42F2FF",
      magenta: "#FF2A88",
      gold: "#FFC86B",
      coral: "#FF4E78",
      groundDeep: "#070314",
      groundHorizon: "#200838",
      roadBase: "#0C061C",
      roadEdge: "#FF2A88",
      palmFill: "#0A0318",
      palmRim: "#42F2FF",
      textCream: "#F4F8FF",
      textLilac: "#B7C6F5",
    },
    miami_pastel: {
      skyStops: [
        [0.00, "#14103B"],
        [0.24, "#2F2269"],
        [0.50, "#6E3A8A"],
        [0.74, "#CE5A93"],
        [0.90, "#FF9B7D"],
        [1.00, "#FFEBB5"],
      ],
      sunStops: [
        [0.00, "#FFFDE0"],
        [0.35, "#FFE08A"],
        [0.70, "#FF857D"],
        [1.00, "#EA4893"],
      ],
      sunGlow: "#FF9585",
      cloudTop: "#44286E",
      cloudMid: "#9B4882",
      cloudLit: "#FFD8A4",
      mtnLit: "#6B317B",
      mtnShadow: "#201040",
      mtnRim: "#FFD494",
      cityDark: "#1B0F38",
      citySide: "#341F63",
      cityRim: "#7CF7FF",
      cyan: "#6BF5FF",
      magenta: "#FF5CB0",
      gold: "#FFE08A",
      coral: "#FF7E82",
      groundDeep: "#140A2E",
      groundHorizon: "#3B185C",
      roadBase: "#1B0F38",
      roadEdge: "#6BF5FF",
      palmFill: "#1A0B33",
      palmRim: "#FFC58A",
      textCream: "#FFF9F0",
      textLilac: "#E6D2FA",
    },
  };

  class VaporwaveRenderer {
    constructor(w, h, opts = {}) {
      this.w = w;
      this.h = h;
      this.isPortrait = h > w;
      this.scale = Math.min(w, h) / 1080;
      const preset = PRESETS[opts.preset || "sunset_neon"] || PRESETS.sunset_neon;
      this.pal = Object.assign({}, preset, opts.palette || {});
      this.postPreset = "vaporwave";
      this.seed = opts.seed ?? 1986;

      this._initStars();
      this._initSkyline();
      this._initMountains();
    }

    _initStars() {
      const rng = R.makeRng(this.seed + 11);
      this.stars = [];
      for (let i = 0; i < 88; i++) {
        this.stars.push({
          nx: rng(),
          ny: 0.02 + Math.pow(rng(), 1.35) * 0.42,
          r: (0.7 + rng() * 1.9) * this.scale,
          ph: rng() * Math.PI * 2,
          spd: 1.4 + rng() * 3.2,
          tint: rng() > 0.72 ? this.pal.cyan : rng() > 0.45 ? this.pal.gold : "#FFF8F0",
          cross: rng() > 0.86,
        });
      }
    }

    _initMountains() {
      const rng = R.makeRng(this.seed + 37);
      // Sculpted angular 1980s low-poly mountain profile with an intentional central valley for the sunset sun!
      this.mtnPeaks = [];
      const count = 22;
      for (let i = 0; i <= count; i++) {
        const u = i / count; // 0..1 across width
        const centerDist = Math.abs(u - 0.5) * 2; // 0 at center, 1 at edges
        const valleyMask = 0.12 + 0.92 * Math.pow(centerDist, 1.15);
        const ridgeH = (0.068 + rng() * 0.115) * valleyMask;
        this.mtnPeaks.push({
          u,
          h: ridgeH,
          facetSkew: (rng() - 0.5) * 0.022,
          ridgeCrease: 0.35 + rng() * 0.30,
        });
      }
    }

    _initSkyline() {
      const rng = R.makeRng(this.seed + 73);
      this.buildings = [];
      let u = -0.02;
      while (u < 1.02) {
        const bw = 0.018 + rng() * 0.030;
        const centerDist = Math.abs(u + bw * 0.5 - 0.5) * 2;
        // Taller Art-Deco clusters flanking the sun, low waterfront promenade in center so sun shines freely!
        const clusterGain = centerDist < 0.24 ? 0.28 : 0.62 + 0.55 * Math.sin(centerDist * Math.PI * 0.85);
        const bh = (0.024 + rng() * 0.072) * clusterGain;
        const style = rng();
        const windows = [];
        const cols = Math.max(2, Math.floor((bw * this.w) / (11 * this.scale)));
        const rows = Math.max(2, Math.floor((bh * this.h) / (13 * this.scale)));
        for (let r = 0; r < rows; r++) {
          const stripMode = rng() > 0.52;
          for (let c = 0; c < cols; c++) {
            if (stripMode ? (r % 2 === 0 && rng() > 0.28) : rng() > 0.62) {
              const colPick = rng();
              windows.push({
                rx: (c + 0.22) / cols,
                ry: (r + 0.24) / rows,
                rw: 0.54 / cols,
                rh: 0.44 / rows,
                col: colPick > 0.68 ? this.pal.cyan : colPick > 0.30 ? this.pal.gold : this.pal.magenta,
                a: 0.42 + rng() * 0.48,
              });
            }
          }
        }
        this.buildings.push({
          u,
          bw,
          bh,
          hasSpire: style > 0.76 && bh > 0.045,
          spireH: 0.016 + rng() * 0.026,
          steppedTop: style > 0.42 && style <= 0.76,
          beaconPh: rng() * Math.PI * 2,
          sideWidth: 0.20 + rng() * 0.14,
          windows,
        });
        u += bw + (0.002 + rng() * 0.007);
      }
    }

    /** 1. Rich twilight-to-molten-sunset sky + starfield + shooting star + 1980s airbrush stratus clouds. */
    drawSkyAndClouds(ctx, horizonY, t = 0, opts = {}) {
      const W = this.w, H = this.h, sc = this.scale;
      const skyG = ctx.createLinearGradient(0, 0, 0, horizonY);
      for (const [stop, hex] of this.pal.skyStops) skyG.addColorStop(stop, hex);
      ctx.fillStyle = skyG;
      ctx.fillRect(0, 0, W, horizonY + 6);

      // Delicate upper-stratosphere starfield
      for (const st of this.stars) {
        const y = st.ny * horizonY;
        const fade = R.smoothstep(horizonY * 0.74, horizonY * 0.12, y);
        const tw = 0.45 + 0.55 * Math.sin(t * st.spd + st.ph);
        const a = fade * tw * 0.92;
        if (a < 0.04) continue;
        const x = st.nx * W;
        ctx.fillStyle = R.rgba(st.tint, a);
        ctx.beginPath();
        ctx.arc(x, y, st.r, 0, Math.PI * 2);
        ctx.fill();
        if (st.cross && tw > 0.72) {
          ctx.strokeStyle = R.rgba(st.tint, a * 0.55);
          ctx.lineWidth = 1.0 * sc;
          const arm = st.r * 3.8;
          ctx.beginPath();
          ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y);
          ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm);
          ctx.stroke();
        }
      }

      // Single graceful shooting star gliding across upper twilight sky (t = 1.8s..3.6s)
      const shootP = R.invLerp(1.8, 3.6, t);
      if (shootP > 0 && shootP < 1) {
        const env = Math.sin(shootP * Math.PI);
        const sx0 = W * 0.78 - shootP * W * 0.28;
        const sy0 = horizonY * 0.14 + shootP * horizonY * 0.15;
        const tx = sx0 + W * 0.095;
        const ty = sy0 - horizonY * 0.052;
        const sg = ctx.createLinearGradient(sx0, sy0, tx, ty);
        sg.addColorStop(0.0, R.rgba("#FFFDF2", 0.95 * env));
        sg.addColorStop(0.35, R.rgba(this.pal.cyan, 0.55 * env));
        sg.addColorStop(1.0, R.rgba(this.pal.cyan, 0));
        ctx.strokeStyle = sg;
        ctx.lineWidth = 2.2 * sc;
        ctx.beginPath();
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = R.rgba("#FFFFFF", 0.95 * env);
        ctx.beginPath();
        ctx.arc(sx0, sy0, 2.4 * sc, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sculpted 1980s City-Pop / Airbrush horizontal twilight stratus clouds
      const clouds = opts.clouds || [
        { x: W * 0.18 + t * 9 * sc, y: horizonY * 0.49, rx: W * 0.21, ry: 22 * sc, puffs: 4, a: 0.72 },
        { x: W * 0.83 - t * 7 * sc, y: horizonY * 0.44, rx: W * 0.22, ry: 22 * sc, puffs: 5, a: 0.66 },
        { x: W * 0.24 + t * 5 * sc, y: horizonY * 0.72, rx: W * 0.19, ry: 16 * sc, puffs: 3, a: 0.56 },
        { x: W * 0.76 - t * 6 * sc, y: horizonY * 0.68, rx: W * 0.20, ry: 18 * sc, puffs: 4, a: 0.60 },
      ];
      for (const cl of clouds) {
        this._drawAirbrushCloud(ctx, cl.x, cl.y, cl.rx, cl.ry, cl.puffs, cl.a);
      }
    }

    _drawAirbrushCloud(ctx, cx, cy, rx, ry, puffs, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(cx, cy - ry * 1.4, cx, cy + ry * 0.9);
      g.addColorStop(0.0, this.pal.cloudTop);
      g.addColorStop(0.58, this.pal.cloudMid);
      g.addColorStop(0.88, this.pal.coral);
      g.addColorStop(1.0, this.pal.cloudLit);

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy + ry * 0.45);
      for (let i = 0; i < puffs; i++) {
        const u0 = i / puffs;
        const u1 = (i + 1) / puffs;
        const um = (u0 + u1) * 0.5;
        const dome = Math.sin(um * Math.PI);
        const px = cx - rx + um * rx * 2;
        const py = cy - ry * (0.55 + dome * 1.15);
        const ex = cx - rx + u1 * rx * 2;
        const ey = cy + ry * (0.28 - Math.sin(u1 * Math.PI) * 0.35);
        ctx.quadraticCurveTo(px, py, ex, ey);
      }
      ctx.quadraticCurveTo(cx, cy + ry * 0.85, cx - rx, cy + ry * 0.45);
      ctx.closePath();
      ctx.fill();

      // Warm sunset underside highlight rim
      ctx.strokeStyle = R.rgba(this.pal.gold, 0.48);
      ctx.lineWidth = 2.0 * this.scale;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.84, cy + ry * 0.46);
      ctx.quadraticCurveTo(cx, cy + ry * 0.72, cx + rx * 0.84, cy + ry * 0.42);
      ctx.stroke();
      ctx.restore();
    }

    /** 2. Iconic Outrun / Vaporwave sliced sunset solar disc with warm optical corona & horizon shimmer. */
    drawSlicedSun(ctx, sunX, sunY, sunR, horizonY, t = 0) {
      ctx.save();

      // Wide atmospheric sunset halo (kept softer in center so Outrun slits stay razor-crisp!)
      const haloR = sunR * 2.75;
      const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.65, sunX, sunY, haloR);
      halo.addColorStop(0.00, R.rgba("#FFAE68", 0.32));
      halo.addColorStop(0.32, R.rgba(this.pal.sunGlow, 0.28));
      halo.addColorStop(0.65, R.rgba(this.pal.magenta, 0.12));
      halo.addColorStop(1.00, R.rgba(this.pal.magenta, 0.0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Clip to sky above horizon + carve unmistakable Outrun atmospheric refraction slices!
      ctx.beginPath();
      ctx.rect(0, 0, this.w, horizonY);
      ctx.clip();

      const topY = sunY - sunR;
      const botY = Math.min(horizonY, sunY + sunR);
      const visH = Math.max(sunR, botY - topY);

      ctx.save();
      // First clip strictly to the circular solar disc so slits NEVER poke outside the circle!
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();

      // Now carve 6 exponentially widening Outrun refraction slices inside the disc via evenodd!
      ctx.beginPath();
      ctx.rect(sunX - sunR - 10, topY - 10, sunR * 2 + 20, visH + 20);
      const slitSpecs = [
        { frac: 0.44, h: 0.016 },
        { frac: 0.54, h: 0.024 },
        { frac: 0.64, h: 0.034 },
        { frac: 0.74, h: 0.046 },
        { frac: 0.84, h: 0.058 },
        { frac: 0.93, h: 0.068 },
      ];
      const shimmerShift = Math.sin(t * 2.2) * sunR * 0.005;
      for (let i = 0; i < slitSpecs.length; i++) {
        const sp = slitSpecs[i];
        const sy = topY + sp.frac * visH + shimmerShift * (i * 0.25);
        const sh = sp.h * visH * 0.92;
        ctx.rect(sunX - sunR - 10, sy, sunR * 2 + 20, sh);
      }
      ctx.clip("evenodd");

      const sunG = ctx.createLinearGradient(sunX, topY, sunX, botY);
      for (const [stop, hex] of this.pal.sunStops) sunG.addColorStop(stop, hex);
      ctx.fillStyle = sunG;
      ctx.fillRect(sunX - sunR - 4, topY - 4, sunR * 2 + 8, visH + 8);

      // Subtle incandescent inner zenith highlight
      const hiG = ctx.createRadialGradient(sunX, sunY - sunR * 0.42, sunR * 0.05, sunX, sunY - sunR * 0.2, sunR * 0.75);
      hiG.addColorStop(0.0, "rgba(255, 255, 245, 0.48)");
      hiG.addColorStop(1.0, "rgba(255, 255, 245, 0)");
      ctx.fillStyle = hiG;
      ctx.fillRect(sunX - sunR, topY, sunR * 2, sunR * 1.1);
      ctx.restore();

      // Fine warm atmospheric glow line hugging horizon beneath sun
      const hBand = ctx.createLinearGradient(0, horizonY - sunR * 0.18, 0, horizonY + 4);
      hBand.addColorStop(0.0, R.rgba(this.pal.gold, 0));
      hBand.addColorStop(0.75, R.rgba(this.pal.coral, 0.18));
      hBand.addColorStop(1.0, R.rgba("#FFEAB0", 0.42));
      ctx.fillStyle = hBand;
      ctx.fillRect(0, horizonY - sunR * 0.18, this.w, sunR * 0.18 + 4);

      ctx.restore();
    }

    /** 3. Split-lit faceted 1980s low-poly twilight mountains with backlit sunset ridge rims. */
    drawMountainRange(ctx, horizonY, parallaxX = 0) {
      const W = this.w, H = this.h, sc = this.scale;
      ctx.save();
      ctx.translate(parallaxX, 0);

      // Base shadowed mountain silhouette
      ctx.beginPath();
      ctx.moveTo(-80, horizonY + 4);
      for (const p of this.mtnPeaks) {
        ctx.lineTo(p.u * (W + 160) - 80, horizonY - p.h * H);
      }
      ctx.lineTo(W + 80, horizonY + 4);
      ctx.closePath();
      const mG = ctx.createLinearGradient(0, horizonY - H * 0.14, 0, horizonY);
      mG.addColorStop(0.0, "#230C42");
      mG.addColorStop(1.0, this.pal.mtnShadow);
      ctx.fillStyle = mG;
      ctx.fill();

      // Sun-facing geometric rock facets (light radiates outward from center sun at x = W * 0.5!)
      for (let i = 0; i < this.mtnPeaks.length - 1; i++) {
        const a = this.mtnPeaks[i];
        const b = this.mtnPeaks[i + 1];
        const ax = a.u * (W + 160) - 80;
        const ay = horizonY - a.h * H;
        const bx = b.u * (W + 160) - 80;
        const by = horizonY - b.h * H;
        const isPeakA = a.h >= b.h;
        const px = isPeakA ? ax : bx;
        const py = isPeakA ? ay : by;
        const vx = isPeakA ? bx : ax;
        const vy = isPeakA ? by : ay;

        // Facet facing the center sunset receives magenta-violet key light!
        const facesSun = (px < W * 0.5 && vx > px) || (px >= W * 0.5 && vx < px);
        const midX = R.lerp(px, vx, 0.52) + a.facetSkew * W;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(vx, vy);
        ctx.lineTo(midX, horizonY + 2);
        ctx.closePath();
        ctx.fillStyle = facesSun ? R.rgba(this.pal.mtnLit, 0.72) : R.rgba("#0C041C", 0.55);
        ctx.fill();
      }

      // Razor-crisp sunset rim light tracing the entire mountain crest
      ctx.beginPath();
      for (let i = 0; i < this.mtnPeaks.length; i++) {
        const p = this.mtnPeaks[i];
        const x = p.u * (W + 160) - 80;
        const y = horizonY - p.h * H;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = R.rgba(this.pal.mtnRim, 0.72);
      ctx.lineWidth = 2.0 * sc;
      ctx.lineJoin = "miter";
      ctx.stroke();

      ctx.restore();
    }

    /** 4. 1980s Retro-Future Coastal Skyline + illuminated window grids + gliding monorail light trail. */
    drawRetroSkyline(ctx, horizonY, t = 0, parallaxX = 0) {
      const W = this.w, H = this.h, sc = this.scale;
      ctx.save();
      ctx.translate(parallaxX, 0);

      for (const b of this.buildings) {
        const x = b.u * W;
        const bw = b.bw * W;
        const bh = b.bh * H;
        const y = horizonY - bh;

        // Main dark twilight facade
        ctx.fillStyle = this.pal.cityDark;
        ctx.fillRect(x, y, bw, bh + 3);

        // Specular sunward side plane (faces center sun)
        const sw = bw * b.sideWidth;
        const sunSideX = (x + bw * 0.5 < W * 0.5) ? (x + bw - sw) : x;
        ctx.fillStyle = this.pal.citySide;
        ctx.fillRect(sunSideX, y, sw, bh + 3);

        // Art-Deco stepped crown
        if (b.steppedTop) {
          ctx.fillStyle = this.pal.cityDark;
          ctx.fillRect(x + bw * 0.18, y - bh * 0.14, bw * 0.64, bh * 0.15);
          ctx.strokeStyle = R.rgba(this.pal.cityRim, 0.55);
          ctx.lineWidth = 1.2 * sc;
          ctx.beginPath();
          ctx.moveTo(x + bw * 0.18, y - bh * 0.14);
          ctx.lineTo(x + bw * 0.82, y - bh * 0.14);
          ctx.stroke();
        }

        // Broadcast antenna spire + smoothly blinking crimson aviation beacon
        if (b.hasSpire) {
          const sx = x + bw * 0.5;
          const sh = b.spireH * H;
          ctx.strokeStyle = R.rgba(this.pal.cityRim, 0.65);
          ctx.lineWidth = 1.6 * sc;
          ctx.beginPath();
          ctx.moveTo(sx, y);
          ctx.lineTo(sx, y - sh);
          ctx.stroke();
          const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 4.2 + b.beaconPh));
          ctx.fillStyle = R.rgba("#FF2D62", pulse);
          ctx.beginPath();
          ctx.arc(sx, y - sh, 2.8 * sc, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp illuminated architectural window grid
        for (const w of b.windows) {
          ctx.fillStyle = R.rgba(w.col, w.a);
          ctx.fillRect(x + w.rx * bw, y + w.ry * bh, Math.max(1.5, w.rw * bw), Math.max(1.5, w.rh * bh));
        }

        // Thin neon rim edge facing the sun
        const edgeX = (x + bw * 0.5 < W * 0.5) ? (x + bw) : x;
        ctx.strokeStyle = R.rgba(this.pal.cityRim, 0.42);
        ctx.lineWidth = 1.2 * sc;
        ctx.beginPath();
        ctx.moveTo(edgeX, y);
        ctx.lineTo(edgeX, horizonY);
        ctx.stroke();
      }

      // Elevated 1980s Monorail Bridge + sleek cyan-gold light-train streaking across horizon!
      const railY = horizonY - 12 * sc;
      ctx.strokeStyle = R.rgba("#1A0A3A", 0.9);
      ctx.lineWidth = 3.5 * sc;
      ctx.beginPath();
      ctx.moveTo(-40, railY);
      ctx.lineTo(W + 40, railY);
      ctx.stroke();

      const trainU = ((t * 0.18 + 0.14) % 1.35) - 0.18;
      const tx = trainU * W;
      const tLen = 148 * sc;
      const tg = ctx.createLinearGradient(tx - tLen, railY, tx + 18 * sc, railY);
      tg.addColorStop(0.0, R.rgba(this.pal.cyan, 0.0));
      tg.addColorStop(0.65, R.rgba(this.pal.cyan, 0.65));
      tg.addColorStop(0.92, "#FFFFFF");
      tg.addColorStop(1.0, R.rgba(this.pal.gold, 0.95));
      ctx.strokeStyle = tg;
      ctx.lineWidth = 3.6 * sc;
      ctx.beginPath();
      ctx.moveTo(tx - tLen, railY - 1.5 * sc);
      ctx.lineTo(tx + 12 * sc, railY - 1.5 * sc);
      ctx.stroke();

      ctx.restore();
    }

    /**
     * 5. Mathematically exact 3D-projected perspective Synthwave Grid + Wet Reflective Coastal Highway
     *    + Rushing perspective streetlights & flanking coastal palm silhouettes.
     */
    drawPerspectiveWorld(ctx, horizonY, bottomY, t = 0, opts = {}) {
      const W = this.w, sc = this.scale;
      const vanishX = opts.vanishX ?? W * 0.5;
      const speed = opts.speed ?? 2.35; // 3D world units/sec
      const spanH = bottomY - horizonY;
      const roadHalfAtBottom = opts.roadHalfWidth ?? (this.isPortrait ? W * 0.42 : W * 0.28);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, W, spanH + 4);
      ctx.clip();

      // Deep velvet twilight ground plane with warm horizon glow bounce
      const gBg = ctx.createLinearGradient(0, horizonY, 0, bottomY);
      gBg.addColorStop(0.00, this.pal.groundHorizon);
      gBg.addColorStop(0.22, "#150730");
      gBg.addColorStop(1.00, this.pal.groundDeep);
      ctx.fillStyle = gBg;
      ctx.fillRect(0, horizonY, W, spanH + 4);

      // ---- A. PERSPECTIVE 3D SYNTHWAVE NEON TERRAIN GRID (Exact y = horizonY + spanH * (zMin / z)!) ----
      const zMin = 0.85;
      const zMax = 18.0;
      const flow = (t * speed) % 1.0;

      // Subtle magenta/cyan horizon atmospheric glow spilling across the grid
      const hGlow = ctx.createLinearGradient(0, horizonY, 0, horizonY + spanH * 0.32);
      hGlow.addColorStop(0.0, R.rgba(this.pal.magenta, 0.42));
      hGlow.addColorStop(0.45, R.rgba(this.pal.cyan, 0.12));
      hGlow.addColorStop(1.0, R.rgba(this.pal.magenta, 0.0));
      ctx.fillStyle = hGlow;
      ctx.fillRect(0, horizonY, W, spanH * 0.34);

      // Longitude perspective rays fanning cleanly out from vanishing point
      const rayCount = this.isPortrait ? 14 : 20;
      for (let i = -rayCount; i <= rayCount; i++) {
        const bx = vanishX + i * (W * (this.isPortrait ? 0.145 : 0.095));
        const distFromRoad = Math.abs(bx - vanishX);
        const isOuter = distFromRoad > roadHalfAtBottom * 0.96;
        if (!isOuter) continue;
        const rayG = ctx.createLinearGradient(vanishX, horizonY, bx, bottomY);
        rayG.addColorStop(0.0, R.rgba(this.pal.magenta, 0.12));
        rayG.addColorStop(0.35, R.rgba(this.pal.magenta, 0.58));
        rayG.addColorStop(1.0, R.rgba(this.pal.cyan, 0.72));
        ctx.strokeStyle = rayG;
        ctx.lineWidth = 1.65 * sc;
        ctx.beginPath();
        ctx.moveTo(vanishX, horizonY);
        ctx.lineTo(bx, bottomY);
        ctx.stroke();
      }

      // Latitude perspective scanlines advancing smoothly toward camera at 60fps
      for (let zi = 0; zi <= 22; zi++) {
        const z = zMin + ((zi - flow + 23) % 23) * ((zMax - zMin) / 22);
        const depth = zMin / z; // 0..1 (1 = bottom near camera, ~0.047 = horizon)
        const y = horizonY + Math.pow(depth, 1.06) * spanH;
        const alpha = R.smoothstep(0.04, 0.38, depth) * 0.85;
        const lw = (0.7 + depth * 2.2) * sc;
        const lineCol = depth > 0.55 ? this.pal.cyan : this.pal.magenta;

        // Left & Right flanks outside the coastal highway
        const roadHalf = depth * roadHalfAtBottom;
        ctx.strokeStyle = R.rgba(lineCol, alpha);
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(vanishX - roadHalf, y);
        ctx.moveTo(vanishX + roadHalf, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // ---- B. WET GLOSSY REFLECTIVE COASTAL HIGHWAY ----
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(vanishX - 4, horizonY);
      ctx.lineTo(vanishX + 4, horizonY);
      ctx.lineTo(vanishX + roadHalfAtBottom, bottomY);
      ctx.lineTo(vanishX - roadHalfAtBottom, bottomY);
      ctx.closePath();
      ctx.save();
      ctx.clip();

      const roadG = ctx.createLinearGradient(0, horizonY, 0, bottomY);
      roadG.addColorStop(0.00, "#240C3D");
      roadG.addColorStop(0.28, "#16092B");
      roadG.addColorStop(1.00, "#0A0418");
      ctx.fillStyle = roadG;
      ctx.fillRect(0, horizonY, W, spanH + 4);

      // Shimmering molten-gold & sunset-coral mirror reflection of the sliced sun on wet asphalt!
      const refBands = 28;
      for (let i = 0; i < refBands; i++) {
        const u = i / refBands; // 0 = horizon, 1 = near
        const y = horizonY + Math.pow(u, 1.55) * spanH * 0.92;
        const bandH = (2.0 + u * 8.5) * sc;
        const wave = Math.sin(u * 26 - t * 6.5) * (5 + u * 16) * sc;
        const refW = (18 + u * roadHalfAtBottom * 0.72) * (0.78 + 0.22 * Math.cos(u * 19 + t * 5.2));
        const col = u < 0.28 ? this.pal.gold : u < 0.62 ? this.pal.coral : this.pal.magenta;
        const a = (1 - u * 0.78) * 0.34;
        const rg = ctx.createLinearGradient(vanishX - refW, y, vanishX + refW, y);
        rg.addColorStop(0.0, R.rgba(col, 0));
        rg.addColorStop(0.5, R.rgba(col, a));
        rg.addColorStop(1.0, R.rgba(col, 0));
        ctx.fillStyle = rg;
        ctx.fillRect(vanishX - refW + wave, y, refW * 2, bandH);
      }

      // Glossy cyan shoulder reflections along inside edges of highway
      for (const side of [-1, 1]) {
        const sg = ctx.createLinearGradient(
          vanishX + side * roadHalfAtBottom * 0.78, bottomY,
          vanishX + side * roadHalfAtBottom, bottomY
        );
        sg.addColorStop(0, R.rgba(this.pal.cyan, 0));
        sg.addColorStop(1, R.rgba(this.pal.cyan, 0.22));
        ctx.fillStyle = sg;
        ctx.fillRect(0, horizonY, W, spanH);
      }

      // Perspective 60fps rushing golden-cream center highway lane dashes!
      const dashCount = 14;
      for (let i = 0; i < dashCount; i++) {
        const z0 = zMin + ((i - flow + dashCount) % dashCount) * ((zMax - zMin) / dashCount);
        const z1 = z0 + 0.42;
        const d0 = zMin / z0;
        const d1 = zMin / z1;
        const y0 = horizonY + Math.pow(d0, 1.06) * spanH;
        const y1 = horizonY + Math.pow(d1, 1.06) * spanH;
        const w0 = Math.max(1.2, d0 * 9.5 * sc);
        const w1 = Math.max(0.8, d1 * 9.5 * sc);
        const a = R.smoothstep(0.05, 0.32, d0) * 0.88;

        ctx.fillStyle = R.rgba(this.pal.gold, a);
        ctx.beginPath();
        ctx.moveTo(vanishX - w1 * 0.5, y1);
        ctx.lineTo(vanishX + w1 * 0.5, y1);
        ctx.lineTo(vanishX + w0 * 0.5, y0);
        ctx.lineTo(vanishX - w0 * 0.5, y0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore(); // end road clip

      // Crisp Glowing Neon Highway Edge Guardrails (outer cyan + inner magenta double rails)
      for (const side of [-1, 1]) {
        ctx.strokeStyle = R.rgba(this.pal.roadEdge, 0.92);
        ctx.lineWidth = 3.2 * sc;
        ctx.beginPath();
        ctx.moveTo(vanishX + side * 4, horizonY);
        ctx.lineTo(vanishX + side * roadHalfAtBottom, bottomY);
        ctx.stroke();

        ctx.strokeStyle = R.rgba(this.pal.magenta, 0.58);
        ctx.lineWidth = 1.6 * sc;
        ctx.beginPath();
        ctx.moveTo(vanishX + side * 6, horizonY);
        ctx.lineTo(vanishX + side * (roadHalfAtBottom + 18 * sc), bottomY);
        ctx.stroke();
      }
      ctx.restore();

      // ---- C. RAZOR-CRISP HORIZON NEON LASER SEAM ----
      const seamG = ctx.createLinearGradient(0, horizonY - 3, 0, horizonY + 5);
      seamG.addColorStop(0.0, R.rgba(this.pal.cyan, 0.0));
      seamG.addColorStop(0.5, R.rgba("#FFF6D6", 0.92));
      seamG.addColorStop(1.0, R.rgba(this.pal.magenta, 0.0));
      ctx.fillStyle = seamG;
      ctx.fillRect(0, horizonY - 3, W, 8);

      ctx.restore(); // end ground clip

      // ---- D. PERSPECTIVE RUSHING COASTAL STREETLAMPS & PALM TREES (Above & Below Horizon!) ----
      const propSlots = 7;
      const props = [];
      for (let i = 0; i < propSlots; i++) {
        // Advance continuously in depth z (from far horizon to near foreground)
        const raw = ((i - ((t * speed * 0.42) % propSlots) + propSlots) % propSlots);
        const z = 1.15 + raw * 2.15;
        const depth = 1.15 / z; // ~0.07 at far, 1.0 at near
        props.push({ z, depth, idx: i });
      }
      props.sort((a, b) => a.depth - b.depth); // Painter's algorithm: far to near

      for (const pr of props) {
        const d = pr.depth;
        if (d < 0.09) continue;
        const alpha = R.smoothstep(0.09, 0.24, d) * R.smoothstep(1.02, 0.88, d);
        if (alpha <= 0.01) continue;
        const baseY = horizonY + Math.pow(d, 1.06) * spanH;
        const roadEdgeX = d * roadHalfAtBottom;

        for (const side of [-1, 1]) {
          // 1980s Curved Coastal Highway Lamp (placed just outside guardrail)
          const lx = vanishX + side * (roadEdgeX + d * 42 * sc);
          const lampH = d * 215 * sc;
          this._drawRetroStreetlamp(ctx, lx, baseY, lampH, side, d, alpha);

          // Organic Coastal Palm Tree slightly further outboard (staggered)
          if (opts.rushingPalms !== false && pr.idx % 2 === (side === -1 ? 0 : 1)) {
            const px = vanishX + side * (roadEdgeX + d * 175 * sc);
            const palmH = d * (this.isPortrait ? 390 : 320) * sc;
            ctx.save();
            ctx.globalAlpha = alpha * 0.96;
            this.drawPalmSilhouette(ctx, px, baseY + d * 14 * sc, palmH, side * -0.18, t, 400 + pr.idx * 17 + side);
            ctx.restore();
          }
        }
      }
    }

    _drawRetroStreetlamp(ctx, x, baseY, h, side, depth, alpha) {
      const sc = this.scale;
      ctx.save();
      ctx.globalAlpha = alpha;
      const armX = x - side * h * 0.24;
      const topY = baseY - h;

      // Tapered midnight-violet pole
      ctx.strokeStyle = "#160830";
      ctx.lineWidth = Math.max(1.2, depth * 5.2 * sc);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, topY + h * 0.14);
      ctx.quadraticCurveTo(x, topY, armX, topY + h * 0.04);
      ctx.stroke();

      // Sun-facing cyan/pink rim edge on pole
      ctx.strokeStyle = R.rgba(this.pal.cyan, 0.55);
      ctx.lineWidth = Math.max(0.7, depth * 1.4 * sc);
      ctx.beginPath();
      ctx.moveTo(x - side * 1.5 * depth, baseY);
      ctx.lineTo(x - side * 1.5 * depth, topY + h * 0.14);
      ctx.stroke();

      // Luminous 1980s Sodium-Vapor / Neon Lamp Head + Soft Volumetric Light Cone
      const lampR = Math.max(2.2, depth * 7.5 * sc);
      const bulbCol = side < 0 ? this.pal.cyan : this.pal.gold;
      const glow = ctx.createRadialGradient(armX, topY + h * 0.05, lampR * 0.2, armX, topY + h * 0.05, lampR * 6.5);
      glow.addColorStop(0.0, "#FFFFFF");
      glow.addColorStop(0.25, R.rgba(bulbCol, 0.85));
      glow.addColorStop(1.0, R.rgba(bulbCol, 0.0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(armX, topY + h * 0.05, lampR * 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /** 6. Organic curved California/Okinawa coastal palm tree with swaying asymmetrical fronds & sunset rim light. */
    drawPalmSilhouette(ctx, baseX, baseY, h, leanDir = 0.22, t = 0, seed = 901) {
      const r = R.makeRng(seed);
      const sway = Math.sin(t * 1.45 + seed * 0.37) * 0.035;
      const lean = leanDir + sway;
      const topX = baseX + h * lean;
      const topY = baseY - h;
      const midX = baseX + h * lean * 0.36;
      const midY = baseY - h * 0.52;
      const baseW = Math.max(4, h * 0.052);
      const topW = Math.max(2, h * 0.022);

      ctx.save();
      // Gently curving tapered palm trunk
      const traceTrunk = () => {
        ctx.beginPath();
        ctx.moveTo(baseX - baseW * 0.5, baseY);
        ctx.quadraticCurveTo(midX - baseW * 0.34, midY, topX - topW * 0.5, topY);
        ctx.lineTo(topX + topW * 0.5, topY);
        ctx.quadraticCurveTo(midX + baseW * 0.34, midY, baseX + baseW * 0.5, baseY);
        ctx.closePath();
      };

      // Subtle backlit sunset rim shifted slightly toward screen center
      const rimShift = (baseX < this.w * 0.5) ? 2.2 * this.scale : -2.2 * this.scale;
      ctx.save();
      ctx.translate(rimShift, -1.0 * this.scale);
      traceTrunk();
      ctx.fillStyle = R.rgba(this.pal.palmRim, 0.52);
      ctx.fill();
      ctx.restore();

      traceTrunk();
      ctx.fillStyle = this.pal.palmFill;
      ctx.fill();

      // 8 Organic asymmetrical arched feathery palm fronds (graceful fountain crown, NO vertical spike!)
      const frondSpecs = [
        { ang: -2.96, lenMul: 0.36, lift: 0.16, droop: 0.42 },
        { ang: -2.56, lenMul: 0.42, lift: 0.26, droop: 0.38 },
        { ang: -2.14, lenMul: 0.35, lift: 0.28, droop: 0.30 },
        { ang: -1.04, lenMul: 0.34, lift: 0.28, droop: 0.30 },
        { ang: -0.58, lenMul: 0.43, lift: 0.26, droop: 0.38 },
        { ang: -0.16, lenMul: 0.37, lift: 0.16, droop: 0.44 },
        { ang:  0.24, lenMul: 0.31, lift: 0.08, droop: 0.48 },
        { ang:  2.88, lenMul: 0.30, lift: 0.08, droop: 0.48 },
      ];
      for (let i = 0; i < frondSpecs.length; i++) {
        const fs = frondSpecs[i];
        const ang = fs.ang + (r() - 0.5) * 0.10 + sway * 1.4;
        const len = h * (fs.lenMul + r() * 0.06);
        const dirX = Math.cos(ang);
        const dirY = Math.sin(ang);
        const endX = topX + dirX * len;
        const endY = topY + dirY * len + len * fs.droop;
        const ctrlX = topX + dirX * len * 0.56;
        const ctrlY = topY + dirY * len * 0.52 - len * fs.lift;

        // Backlit sunset edge on upper frond arch
        ctx.strokeStyle = R.rgba(this.pal.palmRim, 0.44);
        ctx.lineWidth = Math.max(1.2, h * 0.011);
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(ctrlX, ctrlY - 2, endX, endY - 1);
        ctx.stroke();

        // Main frond spine
        ctx.strokeStyle = this.pal.palmFill;
        ctx.lineWidth = Math.max(1.6, h * 0.014);
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        // Individual hanging feathery leaflets along underside of frond spine
        const leaflets = 9;
        for (let k = 1; k <= leaflets; k++) {
          const u = k / (leaflets + 1);
          const iu = 1 - u;
          const sx = iu * iu * topX + 2 * iu * u * ctrlX + u * u * endX;
          const sy = iu * iu * topY + 2 * iu * u * ctrlY + u * u * endY;
          const lfLen = len * 0.24 * Math.sin(u * Math.PI);
          const lfW = Math.max(1.4, len * 0.032);
          const driftX = dirX * lfLen * 0.35;
          ctx.fillStyle = this.pal.palmFill;
          ctx.beginPath();
          ctx.moveTo(sx - lfW, sy);
          ctx.quadraticCurveTo(sx + driftX * 0.5, sy + lfLen * 0.55, sx + driftX, sy + lfLen);
          ctx.quadraticCurveTo(sx + lfW, sy + lfLen * 0.42, sx + lfW, sy);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    /**
     * 7. Hero 1980s Retro-Future Wedge Sports Coupe (Countach / Testarossa / DeLorean rear-3/4 silhouette)
     *    Features: sunset-chrome body reflection, sculpted rear louvers, dual glowing LED taillight lightbars,
     *    realistic road suspension bounce, and wet-asphalt specular reflections underneath!
     */
    drawRetroCoupe(ctx, cx, baseY, carScale = 1.0, t = 0, opts = {}) {
      const sc = this.scale * carScale;
      const laneDrift = opts.laneDrift ?? Math.sin(t * 1.15) * 26 * this.scale;
      const bank = (opts.laneDrift !== undefined ? 0 : Math.cos(t * 1.15) * 0.014);
      const bob = Math.sin(t * 11.5) * 1.6 * sc;
      const x = cx + laneDrift;
      const y = baseY + bob;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(bank);
      ctx.scale(sc, sc);

      // 1) Wet-asphalt under-chassis cyan neon reflection + ruby taillight reflection streaks!
      ctx.save();
      const underG = ctx.createRadialGradient(0, 18, 18, 0, 26, 215);
      underG.addColorStop(0.0, R.rgba(this.pal.cyan, 0.34));
      underG.addColorStop(0.55, R.rgba(this.pal.magenta, 0.16));
      underG.addColorStop(1.0, R.rgba(this.pal.cyan, 0.0));
      ctx.fillStyle = underG;
      ctx.beginPath();
      ctx.ellipse(0, 22, 215, 36, 0, 0, Math.PI * 2);
      ctx.fill();

      // Long wet-road ruby taillight reflections streaking toward viewer
      for (const sx of [-98, 98]) {
        const tg = ctx.createLinearGradient(sx, 0, sx, 165);
        tg.addColorStop(0.0, R.rgba("#FF2452", 0.56));
        tg.addColorStop(0.45, R.rgba("#FF426A", 0.22));
        tg.addColorStop(1.0, R.rgba("#FF2452", 0.0));
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(sx - 38, 8);
        ctx.lineTo(sx + 38, 8);
        ctx.lineTo(sx + 62, 165);
        ctx.lineTo(sx - 62, 165);
        ctx.closePath();
        ctx.fill();
      }

      // Grounded ambient occlusion shadow beneath chassis
      ctx.fillStyle = "rgba(5, 2, 14, 0.92)";
      ctx.beginPath();
      ctx.ellipse(0, 8, 168, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2) Wide 1980s Rear Tires (wide low-profile stance)
      ctx.fillStyle = "#080412";
      ctx.beginPath();
      ctx.roundRect(-156, -24, 46, 38, 6);
      ctx.roundRect(110, -24, 46, 38, 6);
      ctx.fill();
      // Subtle cyan/magenta tire tread highlight
      ctx.strokeStyle = R.rgba(this.pal.cyan, 0.28);
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-153, -18, 40, 26);
      ctx.strokeRect(113, -18, 40, 26);

      // 3) Lower Rear Diffuser & Twin Chrome Exhaust Pipes
      ctx.fillStyle = "#0E0620";
      ctx.beginPath();
      ctx.moveTo(-124, -4); ctx.lineTo(124, -4);
      ctx.lineTo(116, 10); ctx.lineTo(-116, 10);
      ctx.closePath();
      ctx.fill();
      for (const ex of [-78, -58, 58, 78]) {
        ctx.fillStyle = "#1D1036";
        ctx.beginPath(); ctx.arc(ex, 2, 6.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = R.rgba(this.pal.gold, 0.65);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // 4) Sculpted Wide Rear Body & Flared Wedge Fenders (Metallic Chrome-Sunset Gradient!)
      const traceBody = () => {
        ctx.beginPath();
        ctx.moveTo(-162, -16);
        ctx.lineTo(-166, -54);
        ctx.lineTo(-142, -74);
        ctx.lineTo(142, -74);
        ctx.lineTo(166, -54);
        ctx.lineTo(162, -16);
        ctx.lineTo(136, -6);
        ctx.lineTo(-136, -6);
        ctx.closePath();
      };
      const bodyG = ctx.createLinearGradient(0, -76, 0, -6);
      bodyG.addColorStop(0.00, "#753588");
      bodyG.addColorStop(0.24, "#311559");
      bodyG.addColorStop(0.54, "#180A36");
      bodyG.addColorStop(1.00, "#0C041E");
      traceBody();
      ctx.fillStyle = bodyG;
      ctx.fill();

      // Sunset sky specular reflection band across top shoulder of rear fenders!
      const deckG = ctx.createLinearGradient(0, -76, 0, -56);
      deckG.addColorStop(0.0, R.rgba("#FFE0A3", 0.85));
      deckG.addColorStop(0.55, R.rgba(this.pal.coral, 0.65));
      deckG.addColorStop(1.0, R.rgba(this.pal.magenta, 0.15));
      ctx.fillStyle = deckG;
      ctx.beginPath();
      ctx.moveTo(-142, -74); ctx.lineTo(142, -74);
      ctx.lineTo(158, -60); ctx.lineTo(-158, -60);
      ctx.closePath();
      ctx.fill();

      // Crisp cyan/magenta geometric chamfer outline
      traceBody();
      ctx.strokeStyle = R.rgba(this.pal.cyan, 0.55);
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // 5) Sculpted Sloped Cabin, Pillars & Classic 1980s Rear Window Louvers!
      const traceCabin = () => {
        ctx.beginPath();
        ctx.moveTo(-124, -74);
        ctx.lineTo(-92, -118);
        ctx.lineTo(92, -118);
        ctx.lineTo(124, -74);
        ctx.closePath();
      };
      const cabG = ctx.createLinearGradient(0, -118, 0, -74);
      cabG.addColorStop(0.0, "#FFB570");
      cabG.addColorStop(0.22, "#592272");
      cabG.addColorStop(1.0, "#1A0A3A");
      traceCabin();
      ctx.fillStyle = cabG;
      ctx.fill();
      ctx.strokeStyle = R.rgba(this.pal.gold, 0.72);
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Dark smoked louver bay + 5 crisp angled 1980s louvers with gold-pink specular highlights!
      ctx.fillStyle = "#0B041B";
      ctx.beginPath();
      ctx.moveTo(-98, -76); ctx.lineTo(-76, -112);
      ctx.lineTo(76, -112); ctx.lineTo(98, -76);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const u = (i + 0.6) / 5.4;
        const ly = R.lerp(-110, -78, u);
        const halfW = R.lerp(74, 94, u);
        ctx.strokeStyle = R.rgba(this.pal.coral, 0.78 - u * 0.25);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-halfW, ly);
        ctx.lineTo(halfW, ly);
        ctx.stroke();
      }

      // Iconic 1980s Wedge Side Mirrors
      ctx.fillStyle = "#2A1250";
      ctx.strokeStyle = R.rgba(this.pal.gold, 0.7);
      ctx.lineWidth = 1.4;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 118, -86);
        ctx.lineTo(s * 136, -92);
        ctx.lineTo(s * 138, -82);
        ctx.lineTo(s * 116, -78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 6) Sleek Wide Rear Spoiler Wing catching sunset rim light
      ctx.fillStyle = "#190938";
      ctx.fillRect(-130, -82, 10, 10);
      ctx.fillRect(120, -82, 10, 10);
      const wingG = ctx.createLinearGradient(0, -88, 0, -78);
      wingG.addColorStop(0.0, "#FFE5A8");
      wingG.addColorStop(0.45, this.pal.magenta);
      wingG.addColorStop(1.0, "#240C48");
      ctx.fillStyle = wingG;
      ctx.beginPath();
      ctx.moveTo(-152, -86); ctx.lineTo(152, -86);
      ctx.lineTo(148, -79); ctx.lineTo(-148, -79);
      ctx.closePath();
      ctx.fill();

      // 7) Full-Width Smoked Taillight Fascia + Luminous Glowing Ruby/Amber 1980s Grid Taillights!
      ctx.fillStyle = "#090315";
      ctx.fillRect(-152, -55, 304, 28);
      ctx.strokeStyle = R.rgba(this.pal.magenta, 0.55);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-152, -55, 304, 28);

      const brakePulse = 0.92 + 0.08 * Math.sin(t * 6.0);
      for (const side of [-1, 1]) {
        const lx = side < 0 ? -146 : 46;
        // Soft optical red halo around taillight cluster
        const halo = ctx.createRadialGradient(lx + 50, -41, 8, lx + 50, -41, 78);
        halo.addColorStop(0.0, R.rgba("#FF2452", 0.65 * brakePulse));
        halo.addColorStop(0.5, R.rgba("#FF1E56", 0.20 * brakePulse));
        halo.addColorStop(1.0, R.rgba("#FF1E56", 0.0));
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(lx + 50, -41, 78, 0, Math.PI * 2); ctx.fill();

        // Crisp 3-bar horizontal glowing LED taillight strips (outer ruby, inner amber-white core)
        for (let r = 0; r < 3; r++) {
          const ry = -50 + r * 7.5;
          ctx.fillStyle = r === 1 ? "#FF8A7A" : "#FF1E4C";
          ctx.fillRect(lx, ry, 100, 4.4);
          ctx.fillStyle = "#FFF1D6";
          ctx.fillRect(lx + 10, ry + 1.2, 80, 1.8);
        }
        // Black vertical grid dividers (classic 1980s pixelated tailbar)
        ctx.fillStyle = "#090315";
        for (let d = 1; d < 5; d++) ctx.fillRect(lx + d * 20, -52, 2.6, 22);
      }

      // Glowing Retro License Plate in Center Fascia (`198X · 86`)
      ctx.fillStyle = "#180B34";
      ctx.fillRect(-34, -52, 68, 22);
      ctx.strokeStyle = R.rgba(this.pal.cyan, 0.85);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-34, -52, 68, 22);
      ctx.fillStyle = this.pal.gold;
      ctx.font = `700 12px ${R.FONTS.mono}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("198X·86", 0, -40.5);

      ctx.restore();
    }

    /** 8. Authentic 1980s Chrome-Beveled Airbrush Retro Emblem (horizon reflection inside metallic letters!). */
    drawChromeEmblem(ctx, cx, cy, text = "198X", subtitle = "NEON HORIZON", sizeMul = 1.0) {
      const sc = this.scale * sizeMul;
      ctx.save();
      ctx.translate(cx, cy);

      // Sleek geometric Art-Deco / Outrun wing speed-lines flanking emblem
      const wingW = 195 * sc;
      for (let i = 0; i < 3; i++) {
        const yOff = (-14 + i * 14) * sc;
        const inset = i * 24 * sc;
        ctx.strokeStyle = R.rgba(i === 1 ? this.pal.gold : this.pal.cyan, 0.72 - i * 0.14);
        ctx.lineWidth = (2.4 - i * 0.4) * sc;
        ctx.beginPath();
        ctx.moveTo(-wingW + inset, yOff); ctx.lineTo(-96 * sc, yOff);
        ctx.moveTo(96 * sc, yOff); ctx.lineTo(wingW - inset, yOff);
        ctx.stroke();
      }

      // Chrome airbrush horizon-reflection fill gradient (classic 1980s chrome logo!)
      const fontSize = Math.round(74 * sc);
      ctx.font = `900 ${fontSize}px ${R.FONTS.sans}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const chG = ctx.createLinearGradient(0, -fontSize * 0.48, 0, fontSize * 0.48);
      chG.addColorStop(0.00, "#3AE8FF");
      chG.addColorStop(0.32, "#FFFFFF");
      chG.addColorStop(0.49, "#240B48"); // Reflected dark horizon line!
      chG.addColorStop(0.54, "#FF3E94"); // Reflected neon horizon flash!
      chG.addColorStop(0.76, "#FFCA6B");
      chG.addColorStop(1.00, "#FFF7DE");

      // Subtle deep plum extrusion shadow
      ctx.fillStyle = "rgba(12, 4, 28, 0.78)";
      ctx.fillText(text, 3.5 * sc, 4.5 * sc);

      ctx.fillStyle = chG;
      ctx.fillText(text, 0, 0);

      // Razor chrome outline highlight
      ctx.strokeStyle = R.rgba("#FFFFFF", 0.72);
      ctx.lineWidth = 1.6 * sc;
      ctx.strokeText(text, 0, 0);

      if (subtitle) {
        ctx.fillStyle = this.pal.gold;
        ctx.font = `700 ${Math.round(17 * sc)}px ${R.FONTS.mono}`;
        ctx.fillText(subtitle.split("").join(" "), 0, fontSize * 0.58);
      }
      ctx.restore();
    }

    /** 9. Subtle Authentic 1980s VCR / Camcorder Top Analog OSD Bar (OFL GewuMono). */
    drawVhsTopBar(ctx, t = 0, opts = {}) {
      const W = this.w, sc = this.scale;
      const barH = Math.round((this.isPortrait ? 78 : 64) * sc);
      const leftText = opts.leftText || "PLAY ▶  SP";
      const rightText = opts.rightText || "STYLE #09  ·  1980S VAPORWAVE";
      const secs = Math.floor(t);
      const frames = Math.floor((t - secs) * 60);
      const tc = `00:00:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;

      ctx.save();
      ctx.fillStyle = "rgba(9, 4, 24, 0.84)";
      ctx.fillRect(0, 0, W, barH);

      // Dual neon hairline underline (cyan left -> magenta right)
      const ulG = ctx.createLinearGradient(0, 0, W, 0);
      ulG.addColorStop(0.0, this.pal.cyan);
      ulG.addColorStop(0.5, this.pal.gold);
      ulG.addColorStop(1.0, this.pal.magenta);
      ctx.fillStyle = ulG;
      ctx.fillRect(0, barH - 2.5 * sc, W, 2.5 * sc);

      ctx.font = `700 ${Math.round(20 * sc)}px ${R.FONTS.mono}`;
      ctx.textBaseline = "middle";
      const cy = barH * 0.5;

      // Left VCR indicator + live 60fps timecode
      ctx.fillStyle = this.pal.cyan;
      ctx.textAlign = "left";
      ctx.fillText(`${leftText}   ${tc}`, 40 * sc, cy);

      // Right Studio Style badge
      ctx.fillStyle = this.pal.gold;
      ctx.textAlign = "right";
      ctx.fillText(rightText, W - 40 * sc, cy);
      ctx.restore();
    }

    /** 10. Material-Native 1980s CRT / Cassette Editorial Title Plate (Portrait Style Lab / Title Card). */
    drawEditorialPlate(ctx, kicker, title, subtitle, opts = {}) {
      const W = this.w, H = this.h, sc = this.scale;
      const boxW = opts.width ?? (W - 124 * sc);
      const boxH = opts.height ?? (244 * sc);
      const bx = (W - boxW) * 0.5;
      const by = opts.y ?? (H - boxH - 102 * sc);

      ctx.save();
      // Deep brushed obsidian-violet CRT bezel plate
      ctx.fillStyle = "rgba(10, 4, 26, 0.90)";
      ctx.fillRect(bx, by, boxW, boxH);

      // Outer electric-cyan & inner hot-magenta dual precision neon frame
      ctx.strokeStyle = R.rgba(this.pal.cyan, 0.88);
      ctx.lineWidth = 2.8 * sc;
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.strokeStyle = R.rgba(this.pal.magenta, 0.52);
      ctx.lineWidth = 1.4 * sc;
      ctx.strokeRect(bx + 10 * sc, by + 10 * sc, boxW - 20 * sc, boxH - 20 * sc);

      // Corner cassette calibration brackets
      const ck = 22 * sc;
      ctx.strokeStyle = this.pal.gold;
      ctx.lineWidth = 3.2 * sc;
      const corners = [
        [bx, by, 1, 1], [bx + boxW, by, -1, 1],
        [bx, by + boxH, 1, -1], [bx + boxW, by + boxH, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy * ck);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * ck, cy);
        ctx.stroke();
      }

      // Kicker
      ctx.fillStyle = this.pal.cyan;
      ctx.font = `700 ${Math.round(20 * sc)}px ${R.FONTS.mono}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(kicker, W * 0.5, by + 48 * sc);

      // Main Title with subtle Sunset Gold-to-Ivory vertical gradient (100% SIL OFL Noto Sans SC!)
      const titleY = by + 122 * sc;
      const tSize = Math.round(52 * sc);
      ctx.font = `900 ${tSize}px ${R.FONTS.sans}`;
      const tg = ctx.createLinearGradient(0, titleY - tSize * 0.5, 0, titleY + tSize * 0.5);
      tg.addColorStop(0.0, "#FFFDF5");
      tg.addColorStop(0.6, "#FFE2A6");
      tg.addColorStop(1.0, "#FF8CA8");
      ctx.fillStyle = tg;
      ctx.fillText(title, W * 0.5, titleY);

      // Thin decorative sunset divider
      const divW = boxW * 0.44;
      const dg = ctx.createLinearGradient(W * 0.5 - divW, 0, W * 0.5 + divW, 0);
      dg.addColorStop(0.0, R.rgba(this.pal.magenta, 0));
      dg.addColorStop(0.5, R.rgba(this.pal.gold, 0.85));
      dg.addColorStop(1.0, R.rgba(this.pal.cyan, 0));
      ctx.fillStyle = dg;
      ctx.fillRect(W * 0.5 - divW, by + 166 * sc, divW * 2, 1.8 * sc);

      // Subtitle (100% SIL OFL Noto Serif SC!)
      ctx.fillStyle = this.pal.textLilac;
      ctx.font = `600 ${Math.round(23 * sc)}px ${R.FONTS.serif}`;
      ctx.fillText(subtitle, W * 0.5, by + 199 * sc);
      ctx.restore();
    }

    /** 11. Material-Native 1980s Vaporwave Lyric / Narrative Subtitle (Ready for 16:9 & 9:16 手书!). */
    drawSubtitle(ctx, text, opts = {}) {
      if (!text) return;
      const sc = this.scale;
      const safe = R.getSafeLayout(this.w, this.h);
      const y = opts.y ?? safe.subtitleY;
      const fontSize = Math.round((opts.fontSize ?? (this.isPortrait ? 38 : 42)) * sc);

      ctx.save();
      ctx.font = `700 ${fontSize}px ${R.FONTS.sans}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const lines = R.wrapText(ctx, text, opts.maxWidth ?? safe.subtitleMaxW);
      const lineH = fontSize * 1.38;
      const totalH = lines.length * lineH;
      const maxW = Math.max(...lines.map(l => ctx.measureText(l).width));
      const padX = 34 * sc, padY = 14 * sc;
      const bx = this.w * 0.5 - maxW * 0.5 - padX;
      const by = y - totalH * 0.5 - padY;
      const bw = maxW + padX * 2;
      const bh = totalH + padY * 2;

      // Dark translucent CRT subtitle strip (clean chamfered rectangle, zero ugly web pills!)
      ctx.fillStyle = "rgba(10, 4, 24, 0.78)";
      ctx.fillRect(bx, by, bw, bh);

      // Top cyan & bottom magenta micro-bars
      ctx.fillStyle = R.rgba(this.pal.cyan, 0.85);
      ctx.fillRect(bx, by, bw, 2.2 * sc);
      ctx.fillStyle = R.rgba(this.pal.magenta, 0.72);
      ctx.fillRect(bx, by + bh - 2.2 * sc, bw, 2.2 * sc);

      lines.forEach((line, idx) => {
        const ly = y - (totalH - lineH) * 0.5 + idx * lineH;
        // Subtle 1980s analog RGB ghost offset
        ctx.fillStyle = R.rgba(this.pal.magenta, 0.42);
        ctx.fillText(line, this.w * 0.5 + 2.0 * sc, ly + 1.0 * sc);
        ctx.fillStyle = R.rgba(this.pal.cyan, 0.35);
        ctx.fillText(line, this.w * 0.5 - 1.5 * sc, ly);
        ctx.fillStyle = this.pal.textCream;
        ctx.fillText(line, this.w * 0.5, ly);
      });
      ctx.restore();
    }
  }

  VaporwaveRenderer.PRESETS = PRESETS;
  global.VaporwaveRenderer = VaporwaveRenderer;
})(typeof window !== "undefined" ? window : globalThis);
