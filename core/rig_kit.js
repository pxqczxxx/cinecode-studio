/**
 * Antigravity Studio v3.0 — Universal 2D Skeleton, Analytical IK, Physics & Asset-Sheet Kit (`window.RIG`)
 * =========================================================================================================
 * Built to kill brittle inline stick figures and style-drift across shots:
 *   1. Analytical 2-Bone IK (`solveTwoBoneIK`) with anti-pop soft knee/elbow damping
 *   2. Terrain / Wheel / Suspension / Crank-Pedal kinematics (`sampleWheelContact`, `evalCrankPedal`)
 *   3. Vestibular head / camera counter-stabilization (`vestibularStabilize`)
 *   4. Deterministic frame-order-independent wind ribbons / scarves / wings (`evalWindRibbon`)
 *   5. Velocity-derived Squash & Stretch & analytical damped secondary springs
 *   6. Reusable SVG `Path2D` Asset Rig Registry + automated Stage-2 `renderAssetSheet` generator
 */
(function (global) {
  "use strict";

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ================= 1. ANALYTICAL 2-BONE INVERSE KINEMATICS =================
  /**
   * Exact law-of-cosines 2-Bone IK solver with anti-pop soft extension damping.
   * bendDir: +1 or -1 controls which side the elbow/knee bends toward.
   * Returns { root, joint, end, angUpper, angLower, stretchRatio }.
   */
  function solveTwoBoneIK(rootX, rootY, targetX, targetY, len1, len2, bendDir = 1, opts = {}) {
    const dx = targetX - rootX;
    const dy = targetY - rootY;
    const rawDist = Math.hypot(dx, dy);
    const minDist = Math.abs(len1 - len2) + 0.001;
    const maxLen = len1 + len2;
    const softMargin = opts.softExtension ?? 0.025; // Prevents sudden knee-lock pop!

    let dist = Math.max(minDist, rawDist);
    const softStart = maxLen * (1 - softMargin);
    if (dist > softStart) {
      // Exponential soft knee/elbow asymptote approaching maxLen * 0.999
      const over = (dist - softStart) / Math.max(1e-5, maxLen * softMargin);
      dist = softStart + (maxLen * 0.999 - softStart) * (1 - Math.exp(-over));
    }

    const baseAngle = Math.atan2(dy, dx);
    const cosA = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
    const angleA = Math.acos(cosA);
    const angUpper = baseAngle + bendDir * angleA;

    const jointX = rootX + Math.cos(angUpper) * len1;
    const jointY = rootY + Math.sin(angUpper) * len1;
    const angLower = Math.atan2(targetY - jointY, targetX - jointX);
    const endX = jointX + Math.cos(angLower) * len2;
    const endY = jointY + Math.sin(angLower) * len2;

    return {
      root: { x: rootX, y: rootY },
      joint: { x: jointX, y: jointY },
      end: { x: endX, y: endY },
      angUpper,
      angLower,
      stretchRatio: clamp(rawDist / maxLen, 0, 1.5),
    };
  }

  /**
   * Draws a tapered anatomical limb capsule along an IK segment (never bare uniform sticks!).
   */
  function traceTaperedLimb(ctx, x1, y1, x2, y2, rStart, rEnd) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 0.5) return;
    const ang = Math.atan2(dy, dx);
    const nx = -dy / len;
    const ny = dx / len;
    ctx.beginPath();
    ctx.arc(x1, y1, rStart, ang + Math.PI * 0.5, ang + Math.PI * 1.5);
    ctx.lineTo(x2 + nx * rEnd, y2 + ny * rEnd);
    ctx.arc(x2, y2, rEnd, ang - Math.PI * 0.5, ang + Math.PI * 0.5);
    ctx.closePath();
  }

  // ================= 2. TERRAIN, WHEEL & CRANK-PEDAL KINEMATICS =================
  /**
   * Computes exact two-wheel contact posture on any continuous terrain function `y = terrainFn(x)`.
   * Returns body anchor, pitch angle, suspension bounce, and both wheel centers.
   */
  function sampleWheelContact(terrainFn, rearX, wheelBase, wheelRadius, t = 0, opts = {}) {
    const eps = 2.0;
    const rearGroundY = terrainFn(rearX);
    const rearSlope = Math.atan2(terrainFn(rearX + eps) - terrainFn(rearX - eps), 2 * eps);

    // Find front wheel X by stepping along approximate slope then refining once
    let frontX = rearX + Math.cos(rearSlope) * wheelBase;
    let frontGroundY = terrainFn(frontX);
    const chordAngle = Math.atan2(frontGroundY - rearGroundY, frontX - rearX);
    frontX = rearX + Math.cos(chordAngle) * wheelBase;
    frontGroundY = terrainFn(frontX);

    const pitch = Math.atan2(frontGroundY - rearGroundY, frontX - rearX);
    const perpX = Math.sin(pitch);
    const perpY = -Math.cos(pitch);

    const rearCenter = { x: rearX + perpX * wheelRadius, y: rearGroundY + perpY * wheelRadius };
    const frontCenter = { x: frontX + perpX * wheelRadius, y: frontGroundY + perpY * wheelRadius };

    // Subtle harmonic suspension bounce coupled to cadence / terrain curvature
    const suspAmp = opts.suspensionAmp ?? 2.4;
    const suspFreq = opts.suspensionFreq ?? 6.2;
    const bounce = Math.sin(t * suspFreq) * suspAmp;

    return {
      rearGround: { x: rearX, y: rearGroundY },
      frontGround: { x: frontX, y: frontGroundY },
      rearCenter,
      frontCenter,
      midCenter: {
        x: (rearCenter.x + frontCenter.x) * 0.5 + perpX * bounce,
        y: (rearCenter.y + frontCenter.y) * 0.5 + perpY * bounce,
      },
      pitch,
      bounce,
    };
  }

  /** Computes circular crank pedal coordinates + foot angle for cycling / rotary rigs. */
  function evalCrankPedal(bbX, bbY, crankRadius, phaseRad, chassisPitch = 0) {
    const a = phaseRad + chassisPitch;
    const px = bbX + Math.cos(a) * crankRadius;
    const py = bbY + Math.sin(a) * crankRadius;
    // Natural ankle feathering through power stroke & recovery
    const footAngle = chassisPitch - 0.14 + Math.sin(phaseRad - 0.6) * 0.18;
    return { x: px, y: py, footAngle, phaseRad };
  }

  // ================= 3. VESTIBULAR STABILIZATION & SECONDARY PHYSICS =================
  /**
   * Natural creature/bird head stabilization (keeps gaze near horizontal while body pitches/bobs).
   */
  function vestibularStabilize(bodyPitch, bodyBounce, t, opts = {}) {
    const pitchResist = opts.pitchResist ?? 0.82;
    const bobLag = opts.bobLag ?? 0.35;
    const breathAmp = opts.breathAmp ?? 0.025;
    const lookBias = opts.lookBias ?? 0;
    return {
      headAngle: -bodyPitch * pitchResist + lookBias + Math.sin(t * 2.4) * breathAmp,
      headOffsetY: -bodyBounce * bobLag + Math.sin(t * 2.4 - 0.8) * 1.4,
    };
  }

  /**
   * Analytical damped spring response (strictly pure f(dt), zero integration state!).
   */
  function dampedSpring(dt, stiffness = 190, damping = 15) {
    if (dt <= 0) return 0;
    const w0 = Math.sqrt(stiffness);
    const zeta = damping / (2 * w0);
    if (zeta < 1) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-zeta * w0 * dt) * (Math.cos(wd * dt) + ((zeta * w0) / wd) * Math.sin(wd * dt));
    }
    return 1 - Math.exp(-w0 * dt) * (1 + w0 * dt);
  }

  /**
   * Velocity-based volume-preserving Squash & Stretch scale pair (sx * sy == 1).
   */
  function squashStretchFromVelocity(vx, vy, maxDeform = 0.18, refSpeed = 900) {
    const speed = Math.hypot(vx, vy);
    const k = clamp(speed / refSpeed, 0, 1) * maxDeform;
    const stretch = 1 + k;
    const squash = 1 / stretch;
    return { stretch, squash, angle: Math.atan2(vy, vx) };
  }

  /**
   * Deterministic Frame-Order-Independent Wind Ribbon / Scarf / Cloak / Banner Chain.
   * Evaluates traveling multi-harmonic waves down a chain of `segments` points anchored at `(ax, ay)`.
   */
  function evalWindRibbon(ax, ay, t, opts = {}) {
    const segments = opts.segments ?? 12;
    const segLen = opts.segLen ?? 14;
    const windAngle = opts.windAngle ?? Math.PI; // Flowing left by default
    const waveSpeed = opts.waveSpeed ?? 7.5;
    const waveFreq = opts.waveFreq ?? 0.55;
    const amp = opts.amp ?? 16;
    const gravity = opts.gravity ?? 2.2;
    const phaseOffset = opts.phaseOffset ?? 0;

    const dirX = Math.cos(windAngle);
    const dirY = Math.sin(windAngle);
    const perpX = -dirY;
    const perpY = dirX;

    const pts = [{ x: ax, y: ay, widthRatio: 1.0 }];
    let cx = ax;
    let cy = ay;
    for (let i = 1; i <= segments; i++) {
      const u = i / segments;
      const env = Math.pow(u, 1.25);
      const primary = Math.sin(t * waveSpeed - i * waveFreq + phaseOffset) * amp * env;
      const secondary = Math.cos(t * waveSpeed * 1.63 - i * waveFreq * 1.9 + phaseOffset) * (amp * 0.28) * env;
      const flutter = primary + secondary;
      const droop = gravity * u * u * segLen * 0.35;

      cx = ax + dirX * (i * segLen) + perpX * flutter;
      cy = ay + dirY * (i * segLen) + perpY * flutter + droop;
      pts.push({ x: cx, y: cy, widthRatio: lerp(1.0, opts.tipTaper ?? 0.32, u) });
    }
    return pts;
  }

  /** Builds a clean filled tapered ribbon path from `evalWindRibbon` points. */
  function traceRibbonPath(ctx, pts, baseHalfWidth = 10) {
    if (!pts || pts.length < 2) return;
    const left = [];
    const right = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const hw = baseHalfWidth * (p.widthRatio ?? 1);
      left.push([p.x + nx * hw, p.y + ny * hw]);
      right.push([p.x - nx * hw, p.y - ny * hw]);
    }
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
  }

  // ================= 4. SVG PATH2D ASSET RIG REGISTRY & STAGE-2 ASSET SHEET =================
  /**
   * Reusable SVG/Vector Asset Rig Registry.
   * Define characters/props ONCE per film so Shot 01 and Shot 08 share 100% identical proportions & craft!
   */
  class AssetRegistry {
    constructor() {
      this.assets = new Map();
    }

    /**
     * Registers a named asset:
     *   - SVG mode: `{ label, category, viewBox: [w,h], parts: [{ d, role, fill?, stroke?, lineWidth? }] }`
     *   - Procedural rig mode: `{ label, category, bounds: [w,h], draw(ctx, state, renderer) }`
     */
    register(id, def) {
      const compiled = Object.assign({ id }, def);
      if (Array.isArray(def.parts)) {
        compiled._paths = def.parts.map(part => ({
          ...part,
          path2d: typeof Path2D !== "undefined" && part.d ? new Path2D(part.d) : null,
        }));
      }
      this.assets.set(id, compiled);
      return compiled;
    }

    get(id) {
      const item = this.assets.get(id);
      if (!item) throw new Error(`AssetRegistry: unknown asset '${id}'`);
      return item;
    }

    list() {
      return Array.from(this.assets.values());
    }

    /** Draws a registered asset centered at (x, y) with uniform scale & optional style renderer. */
    draw(ctx, id, x, y, opts = {}) {
      const item = this.get(id);
      const scale = opts.scale ?? 1.0;
      const rot = opts.rot ?? 0;
      const flipX = opts.flipX ? -1 : 1;

      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      ctx.scale(scale * flipX, scale);

      if (typeof item.draw === "function") {
        item.draw(ctx, opts.state || {}, opts.renderer || null);
      } else if (item._paths) {
        const vb = item.viewBox || [200, 200];
        ctx.translate(-vb[0] * 0.5, -vb[1] * 0.5);
        for (const p of item._paths) {
          if (!p.path2d) continue;
          if (opts.partPainter) {
            opts.partPainter(ctx, p, opts.renderer);
          } else {
            if (p.fill) { ctx.fillStyle = p.fill; ctx.fill(p.path2d); }
            if (p.stroke) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.lineWidth ?? 2; ctx.stroke(p.path2d); }
          }
        }
      }
      ctx.restore();
    }

    /**
     * Stage-2 Producer Sign-Off Generator:
     * Renders all registered film assets into a clean studio inspection grid (`asset_sheet.png`)
     * with proportions, labels, and consistent scale reference bars.
     */
    renderAssetSheet(ctx, w, h, opts = {}) {
      const R = global.STUDIO_RENDER;
      const items = opts.ids ? opts.ids.map(id => this.get(id)) : this.list();
      const title = opts.title || "STAGE-2 FILM ASSET SHEET  //  PROPORTION & CRAFT LOCK";
      const bgHex = opts.bgHex || "#161B22";
      const cardBg = opts.cardBg || "#1E2530";
      const inkHex = opts.inkHex || "#F2EFE9";
      const accentHex = opts.accentHex || "#F0A83C";

      ctx.save();
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, w, h);

      // Header bar
      ctx.fillStyle = accentHex;
      ctx.font = `700 22px ${R ? R.FONTS.mono : "monospace"}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(title, 48, 44);
      ctx.fillStyle = "rgba(242,239,233,0.58)";
      ctx.textAlign = "right";
      ctx.fillText(`ASSETS: ${items.length}  ·  LOCK BEFORE SHOT-01`, w - 48, 44);

      ctx.strokeStyle = "rgba(242,239,233,0.18)";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(44, 72); ctx.lineTo(w - 44, 72); ctx.stroke();

      const cols = opts.cols ?? Math.min(4, Math.max(1, Math.ceil(Math.sqrt(items.length))));
      const rows = Math.max(1, Math.ceil(items.length / cols));
      const pad = 32;
      const topY = 96;
      const cellW = (w - pad * (cols + 1)) / cols;
      const cellH = (h - topY - pad * (rows + 1)) / rows;

      items.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = pad + col * (cellW + pad);
        const cy = topY + row * (cellH + pad);

        ctx.fillStyle = item.cardBg || cardBg;
        ctx.fillRect(cx, cy, cellW, cellH);
        ctx.strokeStyle = "rgba(242,239,233,0.16)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx, cy, cellW, cellH);

        // Subtle scale crosshair in card center
        const midX = cx + cellW * 0.5;
        const midY = cy + cellH * 0.45;
        ctx.strokeStyle = "rgba(242,239,233,0.06)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + 16, midY); ctx.lineTo(cx + cellW - 16, midY);
        ctx.moveTo(midX, cy + 16); ctx.lineTo(midX, cy + cellH - 64);
        ctx.stroke();

        // Clip & render asset scaled nicely to card
        ctx.save();
        ctx.beginPath(); ctx.rect(cx + 6, cy + 6, cellW - 12, cellH - 68); ctx.clip();
        const refBounds = item.bounds || item.viewBox || [260, 260];
        const fitScale = Math.min((cellW - 72) / refBounds[0], (cellH - 120) / refBounds[1], opts.maxScale ?? 1.4);
        this.draw(ctx, item.id, midX, midY, {
          scale: fitScale,
          state: opts.state || { t: 0.8 },
          renderer: opts.renderer || null,
          partPainter: opts.partPainter || null,
        });
        ctx.restore();

        // Card footer tag
        ctx.fillStyle = "rgba(10,14,20,0.65)";
        ctx.fillRect(cx, cy + cellH - 58, cellW, 58);
        ctx.fillStyle = accentHex;
        ctx.font = `700 15px ${R ? R.FONTS.mono : "monospace"}`;
        ctx.textAlign = "left";
        ctx.fillText((item.category || "ASSET").toUpperCase(), cx + 16, cy + cellH - 38);
        ctx.fillStyle = inkHex;
        ctx.font = `700 20px ${R ? R.FONTS.sans : "sans-serif"}`;
        ctx.fillText(item.label || item.id, cx + 16, cy + cellH - 16);
      });
      ctx.restore();
    }
  }

  global.RIG = {
    version: "3.0.0",
    solveTwoBoneIK,
    traceTaperedLimb,
    sampleWheelContact,
    evalCrankPedal,
    vestibularStabilize,
    dampedSpring,
    squashStretchFromVelocity,
    evalWindRibbon,
    traceRibbonPath,
    AssetRegistry,
  };
})(typeof window !== "undefined" ? window : globalThis);
