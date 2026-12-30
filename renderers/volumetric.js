/**
 * Antigravity Studio v3.0 — Cinematic Volumetric God-Rays & Mirror-Obsidian SDK (`window.VolumetricRenderer`)
 * ============================================================================================================
 * Extracted & generalized from CERTIFIED Style #05 (`cinematic_volumetric`).
 * Dual-purpose architecture:
 *   1. Canvas2D Atmospheric Overlays (`drawTyndallShaft`, `drawBokehDust`, `drawArchitecturalFrame`, `drawSubtitle`)
 *      — works standalone OR composited over Three.js / Blender headless renders!
 *   2. Three.js Luxury PBR Stage Factory (`VolumetricRenderer.createThreeStage(canvas, w, h, opts)`)
 *      — builds PMREM HDR studio reflection environment, radial-fading obsidian floor, brushed brass/obsidian
 *        materials, recessed-groove stepped circular plinth (fulfilling Style #05 producer polish todo!), and
 *        60-tick precision watch-bezel armillary rings.
 */
(function (global) {
  "use strict";

  const R = global.STUDIO_RENDER;
  if (!R) throw new Error("VolumetricRenderer requires studio/renderers/common.js loaded first.");

  const DEFAULT_PALETTE = {
    obsidianBg: "#05080F",
    champagneGold: "#E6B14E",
    warmBeam: "#FFE4A2",
    cyanRim: "#52BDFF",
    ivoryText: "#F6EFE2",
    mutedText: "rgba(224, 214, 195, 0.80)",
  };

  class VolumetricRenderer {
    constructor(w, h, opts = {}) {
      this.w = w;
      this.h = h;
      this.scale = Math.min(w, h) / 1080;
      this.pal = Object.assign({}, DEFAULT_PALETTE, opts.palette || {});
      this.postPreset = "noir_gold";
    }

    /** Obsidian dark studio backdrop with subtle radial depth falloff. */
    drawObsidianBase(ctx, focalX = this.w * 0.5, focalY = this.h * 0.44) {
      const g = ctx.createRadialGradient(focalX, focalY, 20, this.w * 0.5, this.h * 0.5, Math.hypot(this.w, this.h) * 0.65);
      g.addColorStop(0.0, "#121928");
      g.addColorStop(0.45, "#080C16");
      g.addColorStop(1.0, "#03050A");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    /** Feathered Diagonal Champagne-Gold Tyndall Volumetric God-Ray Shaft (screen-blended). */
    drawTyndallShaft(ctx, xTop, topW, xBot, botW, yBot, opts = {}) {
      const peakA = opts.alpha ?? 0.24;
      const blurPx = opts.blurPx ?? 32;
      const col = opts.color || this.pal.warmBeam;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.filter = `blur(${blurPx}px)`;
      const g = ctx.createLinearGradient(xTop, 0, xBot, yBot);
      g.addColorStop(0.0, R.rgba(col, peakA));
      g.addColorStop(0.45, R.rgba(this.pal.champagneGold, peakA * 0.62));
      g.addColorStop(0.82, R.rgba(this.pal.champagneGold, peakA * 0.16));
      g.addColorStop(1.0, R.rgba(this.pal.champagneGold, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(xTop - topW * 0.5, -40);
      ctx.lineTo(xTop + topW * 0.5, -40);
      ctx.lineTo(xBot + botW * 0.5, yBot);
      ctx.lineTo(xBot - botW * 0.5, yBot);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /** Beam-illuminated floating Tyndall bokeh dust motes (deterministic seeded f(t)). */
    drawBokehDust(ctx, t, opts = {}) {
      const count = opts.count ?? 90;
      const rng = R.makeRng(opts.seed ?? 5599);
      const beamSlope = opts.beamSlope ?? -0.45;
      const beamCenterX = opts.beamCenterX ?? this.w * 0.62;

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < count; i++) {
        const bx = rng() * this.w;
        const by = rng() * this.h;
        const ph = rng() * Math.PI * 2;
        const spd = 0.6 + rng() * 1.4;
        const r = (1.5 + rng() * 4.2) * this.scale;
        const x = bx + Math.sin(t * spd + ph) * 26;
        const y = ((by - t * (10 + rng() * 14)) % this.h + this.h) % this.h;

        // Motes inside the diagonal god-ray shine 3x brighter!
        const distBeam = Math.abs((x - beamCenterX) - beamSlope * (y - this.h * 0.35)) / (this.w * 0.25);
        const inBeam = Math.exp(-distBeam * distBeam * 1.8);
        const a = (0.08 + inBeam * 0.68) * (0.65 + 0.35 * Math.sin(t * 2.8 + ph));

        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
        g.addColorStop(0.0, `rgba(255, 246, 214, ${a.toFixed(3)})`);
        g.addColorStop(0.45, `rgba(240, 184, 78, ${(a * 0.45).toFixed(3)})`);
        g.addColorStop(1.0, "rgba(240, 184, 78, 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    /** Precision Swiss Architectural Gold Hairline Frame + Side Calibration Ticks. */
    drawArchitecturalFrame(ctx, meta = {}) {
      const pad = Math.round(32 * this.scale);
      ctx.save();
      ctx.strokeStyle = "rgba(230, 177, 78, 0.28)";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(pad, pad, this.w - pad * 2, this.h - pad * 2);

      // Side elevation ticks
      const yMin = this.h * 0.22;
      const yMax = this.h * 0.78;
      const step = Math.round(36 * this.scale);
      for (let y = yMin; y <= yMax; y += step) {
        const major = Math.round((y - yMin) / step) % 4 === 0;
        const len = (major ? 20 : 9) * this.scale;
        ctx.beginPath();
        ctx.moveTo(pad + 4, y); ctx.lineTo(pad + 4 + len, y);
        ctx.moveTo(this.w - pad - 4, y); ctx.lineTo(this.w - pad - 4 - len, y);
        ctx.stroke();
      }

      if (meta.left || meta.right) {
        ctx.font = `600 ${Math.round(17 * this.scale)}px ${R.FONTS.mono}`;
        ctx.textBaseline = "middle";
        const hy = pad + Math.round(24 * this.scale);
        if (meta.left) {
          ctx.fillStyle = "rgba(246, 236, 214, 0.84)";
          ctx.textAlign = "left";
          ctx.fillText(meta.left, pad + 24, hy);
        }
        if (meta.right) {
          ctx.fillStyle = this.pal.champagneGold;
          ctx.textAlign = "right";
          ctx.fillText(meta.right, this.w - pad - 24, hy);
        }
      }
      ctx.restore();
    }

    /** Material-Native Smoked-Obsidian & Hairline-Gold Luxury Subtitle Box (100% SIL OFL fonts). */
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
      const padY = Math.round(16 * layout.scale);
      const boxW = maxLineW + padX * 2;
      const boxH = lines.length * lineH + padY * 2;
      const bx = (this.w - boxW) * 0.5;
      const by = y - boxH * 0.5;

      ctx.fillStyle = "rgba(6, 10, 18, 0.86)";
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = "rgba(230, 177, 78, 0.58)";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(bx, by, boxW, boxH);

      // Precision brass L-brackets on outer corners
      const br = 12;
      ctx.strokeStyle = this.pal.champagneGold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bx, by + br); ctx.lineTo(bx, by); ctx.lineTo(bx + br, by);
      ctx.moveTo(bx + boxW - br, by); ctx.lineTo(bx + boxW, by); ctx.lineTo(bx + boxW, by + br);
      ctx.moveTo(bx, by + boxH - br); ctx.lineTo(bx, by + boxH); ctx.lineTo(bx + br, by + boxH);
      ctx.moveTo(bx + boxW - br, by + boxH); ctx.lineTo(bx + boxW, by + boxH); ctx.lineTo(bx + boxW, by + boxH - br);
      ctx.stroke();

      ctx.fillStyle = this.pal.ivoryText;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      lines.forEach((line, idx) => ctx.fillText(line, this.w * 0.5, by + padY + (idx + 0.5) * lineH));
      ctx.restore();
    }

    /**
     * Turnkey Three.js Luxury PBR Stage Factory (requires `three.min.js` loaded as `window.THREE`).
     * Includes PMREM studio HDR strips, seamless radial floor, recessed brass-grooved plinth,
     * and precision watch-bezel ring builder.
     */
    static createThreeStage(canvas, w, h, opts = {}) {
      const THREE = global.THREE;
      if (!THREE) throw new Error("VolumetricRenderer.createThreeStage requires THREE loaded.");

      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
      renderer.setSize(w, h, false);
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = opts.exposure ?? 1.26;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x04070e);
      scene.fog = new THREE.FogExp2(0x04070e, opts.fogDensity ?? 0.055);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x03050a);
      const addStrip = (x, y, z, sw, sh, col) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
        m.position.set(x, y, z); m.lookAt(0, 0, 0); envScene.add(m);
      };
      addStrip(7, 10, 6, 14, 5, 0xfff0c4);
      addStrip(-8, 5, -4, 12, 6, 0x66c4ff);
      addStrip(0, 11, 2, 16, 4, 0xffffff);
      addStrip(5, 2, 8, 8, 4, 0xffc864);
      scene.environment = pmrem.fromScene(envScene, 0.03).texture;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(opts.fov ?? 38, w / h, 0.1, 80);

      const keySpot = new THREE.SpotLight(0xffd27d, 5.2, 42, Math.PI * 0.28, 0.65, 1.0);
      keySpot.position.set(6.5, 10.5, 5.5);
      keySpot.castShadow = true;
      keySpot.shadow.mapSize.set(2048, 2048);
      scene.add(keySpot);

      const rimCyan = new THREE.PointLight(0x52bdff, 4.0, 28);
      rimCyan.position.set(-7.2, 3.2, -3.5);
      scene.add(rimCyan);

      const materials = {
        obsidianCrystal: new THREE.MeshPhysicalMaterial({
          color: 0x181109, metalness: 0.18, roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05,
          transparent: true, opacity: 0.56, flatShading: true,
        }),
        obsidianSmooth: new THREE.MeshPhysicalMaterial({
          color: 0x0b0e16, metalness: 0.88, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.06,
        }),
        brushedBrass: new THREE.MeshStandardMaterial({
          color: 0xedb854, metalness: 0.96, roughness: 0.14,
        }),
        moltenGold: new THREE.MeshBasicMaterial({ color: 0xffb326, toneMapped: false }),
      };

      function makeBezelRing(radius, tube, scaleZ = 2.0, tickCount = 60) {
        const grp = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 24, 128), materials.brushedBrass);
        ring.scale.z = scaleZ;
        grp.add(ring);
        for (let k = 0; k < tickCount; k++) {
          const a = (k / tickCount) * Math.PI * 2;
          const major = k % 5 === 0;
          const tick = new THREE.Mesh(
            new THREE.BoxGeometry(major ? 0.014 : 0.008, major ? 0.095 : 0.05, 0.02),
            materials.brushedBrass
          );
          const rIn = radius - tube - (major ? 0.04 : 0.02);
          tick.position.set(Math.cos(a) * rIn, Math.sin(a) * rIn, 0);
          tick.rotation.z = a + Math.PI / 2;
          grp.add(tick);
        }
        return grp;
      }

      /** Upgraded stepped precision plinth with recessed brass groove rings & mechanical clasps. */
      function makePrecisionPlinth() {
        const grp = new THREE.Group();
        const specs = [
          { rTop: 1.50, rBot: 1.72, h: 0.26, y: -2.42 },
          { rTop: 1.24, rBot: 1.38, h: 0.22, y: -2.18 },
          { rTop: 1.06, rBot: 1.16, h: 0.20, y: -1.96 },
        ];
        specs.forEach(s => {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 72), materials.obsidianSmooth);
          m.position.y = s.y; m.castShadow = true; m.receiveShadow = true;
          grp.add(m);
        });
        [
          { r: 1.11, y: -1.86, t: 0.020 },
          { r: 1.31, y: -2.07, t: 0.018 },
          { r: 1.56, y: -2.30, t: 0.018 },
        ].forEach(c => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(c.r, c.t, 16, 72), materials.brushedBrass);
          ring.rotation.x = Math.PI / 2; ring.position.y = c.y;
          grp.add(ring);
        });
        // 8 radial micro-mechanical brass clasps around top collar
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.06), materials.brushedBrass);
          clasp.position.set(Math.cos(a) * 1.11, -1.95, Math.sin(a) * 1.11);
          clasp.rotation.y = -a;
          grp.add(clasp);
        }
        return grp;
      }

      return { renderer, scene, camera, keySpot, rimCyan, materials, makeBezelRing, makePrecisionPlinth };
    }
  }

  VolumetricRenderer.DEFAULT_PALETTE = DEFAULT_PALETTE;
  global.VolumetricRenderer = VolumetricRenderer;
})(typeof window !== "undefined" ? window : globalThis);
