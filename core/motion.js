// Antigravity Studio Core — Deterministic 60fps Motion & Tactile Surface Engine
window.STUDIO = (function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);

  const ease = {
    linear: x => clamp(x, 0, 1),
    outCubic: x => 1 - Math.pow(1 - clamp(x, 0, 1), 3),
    inCubic: x => Math.pow(clamp(x, 0, 1), 3),
    inOutCubic: x => { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
    outQuart: x => 1 - Math.pow(1 - clamp(x, 0, 1), 4),
    inOutQuart: x => { x = clamp(x, 0, 1); return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2; },
    outExpo: x => { x = clamp(x, 0, 1); return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); },
    outBack: x => { x = clamp(x, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
  };

  // Analytical damped spring (frame-order independent)
  function spring(t, stiffness = 180, damping = 14) {
    if (t <= 0) return 0;
    const w0 = Math.sqrt(stiffness);
    const zeta = damping / (2 * w0);
    if (zeta < 1) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
    }
    return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  }

  function slamImpact(t, impactT, dur = 0.28) {
    const dt = t - impactT;
    if (dt < 0 || dt > dur) return { squashX: 1, squashY: 1, shakeX: 0, shakeY: 0 };
    const env = Math.exp(-dt * 18);
    const sq = Math.sin(dt * 42) * env;
    return {
      squashX: 1 + sq * 0.08,
      squashY: 1 - sq * 0.08,
      shakeX: Math.sin(dt * 95) * env * 12,
      shakeY: Math.cos(dt * 110) * env * 14
    };
  }

  function makeRng(seed = 1899) {
    let s = seed;
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  function drawPaperTexture(ctx, w, h, baseHex = "#F2EBE0", seed = 1899, vignette = 0.10) {
    const rng = makeRng(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < Math.floor((w * h) / 280); i++) {
      const x = rng() * w, y = rng() * h;
      const a = 0.016 + rng() * 0.036;
      ctx.fillStyle = rng() > 0.45 ? `rgba(88,68,45,${a})` : `rgba(255,253,246,${a * 1.4})`;
      ctx.fillRect(x, y, 1 + rng() * 3.0, 1 + rng() * 1.4);
    }
    if (vignette > 0) {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.18, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, `rgba(38,28,18,${vignette})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  return { clamp, lerp, invLerp, ease, spring, slamImpact, makeRng, drawPaperTexture };
})();
