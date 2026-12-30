/**
 * Antigravity Studio v3.0 — WebGL2 Cinema Post-Processing Engine (`window.CinemaPostFX`)
 * ======================================================================================
 * Drops directly on top of ANY 2D Canvas renderer (`post.render(srcCanvas, frameIndex)`)
 * to lift flat digital vectors into tactile theatrical cinema:
 *   Pass 1: Luminance bright-pass threshold extraction (half-res FBO)
 *   Pass 2 & 3: Separable 9-tap Gaussian Bloom + warm halation blur (ping-pong FBO)
 *   Pass 4: Master Cinema Composite Shader:
 *     - Physical Bloom & warm film halation
 *     - Lens-edge micro Chromatic Aberration (subtle optical realism)
 *     - Procedural paper/fabric normal micro-relief lighting
 *     - Deterministic frame-seeded silver-halide film grain (zero Math.random)
 *     - Filmic ACES-inspired soft toe/shoulder rolloff + split-tone grade + optical vignette
 *
 * Strictly deterministic for 60fps parallel WebCodecs / headless Chrome rendering.
 * Gracefully falls back to Canvas2D if WebGL2 is unavailable.
 */
(function (global) {
  "use strict";

  const PRESETS = {
    neutral: {
      bloomThreshold: 0.78,
      bloomKnee: 0.25,
      bloomStrength: 0.22,
      halationWarmth: 0.35,
      chromaticAberration: 0.0008,
      grainStrength: 0.028,
      grainStepFps: 24,
      paperRelief: 0.015,
      paperScale: 1.0,
      vignetteStrength: 0.22,
      vignetteRadius: 0.76,
      contrast: 1.03,
      saturation: 1.02,
      liftRGB: [0.0, 0.0, 0.0],
      gainRGB: [1.0, 1.0, 1.0],
      filmicMix: 0.18,
      scanlineStrength: 0.0,
      scanlinePitch: 4.0,
    },
    woodcut: {
      bloomThreshold: 0.88,
      bloomKnee: 0.18,
      bloomStrength: 0.08,
      halationWarmth: 0.55,
      chromaticAberration: 0.0004,
      grainStrength: 0.036,
      grainStepFps: 15,
      paperRelief: 0.038,
      paperScale: 1.25,
      vignetteStrength: 0.24,
      vignetteRadius: 0.78,
      contrast: 1.05,
      saturation: 0.98,
      liftRGB: [0.006, 0.003, -0.004],
      gainRGB: [1.01, 0.995, 0.965],
      filmicMix: 0.12,
    },
    felt: {
      bloomThreshold: 0.76,
      bloomKnee: 0.26,
      bloomStrength: 0.18,
      halationWarmth: 0.65,
      chromaticAberration: 0.0007,
      grainStrength: 0.032,
      grainStepFps: 15,
      paperRelief: 0.044,
      paperScale: 1.6,
      vignetteStrength: 0.26,
      vignetteRadius: 0.74,
      contrast: 1.02,
      saturation: 1.04,
      liftRGB: [0.008, 0.004, -0.002],
      gainRGB: [1.02, 1.00, 0.96],
      filmicMix: 0.16,
    },
    hd_pixel: {
      bloomThreshold: 0.66,
      bloomKnee: 0.28,
      bloomStrength: 0.36,
      halationWarmth: 0.50,
      chromaticAberration: 0.0011,
      grainStrength: 0.018,
      grainStepFps: 60,
      paperRelief: 0.0,
      paperScale: 1.0,
      vignetteStrength: 0.28,
      vignetteRadius: 0.74,
      contrast: 1.04,
      saturation: 1.06,
      liftRGB: [-0.002, 0.002, 0.010],
      gainRGB: [1.02, 1.00, 0.98],
      filmicMix: 0.22,
    },
    blueprint: {
      bloomThreshold: 0.72,
      bloomKnee: 0.25,
      bloomStrength: 0.22,
      halationWarmth: 0.12,
      chromaticAberration: 0.0007,
      grainStrength: 0.026,
      grainStepFps: 24,
      paperRelief: 0.030,
      paperScale: 1.1,
      vignetteStrength: 0.25,
      vignetteRadius: 0.78,
      contrast: 1.04,
      saturation: 1.03,
      liftRGB: [-0.004, 0.003, 0.010],
      gainRGB: [0.98, 1.01, 1.03],
      filmicMix: 0.15,
    },
    noir_gold: {
      bloomThreshold: 0.68,
      bloomKnee: 0.28,
      bloomStrength: 0.32,
      halationWarmth: 0.60,
      chromaticAberration: 0.0013,
      grainStrength: 0.038,
      grainStepFps: 24,
      paperRelief: 0.022,
      paperScale: 1.0,
      vignetteStrength: 0.34,
      vignetteRadius: 0.72,
      contrast: 1.07,
      saturation: 1.04,
      liftRGB: [-0.004, -0.001, 0.008],
      gainRGB: [1.03, 1.00, 0.95],
      filmicMix: 0.28,
    },
    vaporwave: {
      bloomThreshold: 0.60,
      bloomKnee: 0.28,
      bloomStrength: 0.44,
      halationWarmth: 0.56,
      chromaticAberration: 0.0015,
      grainStrength: 0.022,
      grainStepFps: 24,
      paperRelief: 0.0,
      paperScale: 1.0,
      scanlineStrength: 0.08,
      scanlinePitch: 4.0,
      vignetteStrength: 0.28,
      vignetteRadius: 0.74,
      contrast: 1.06,
      saturation: 1.08,
      liftRGB: [0.004, -0.002, 0.012],
      gainRGB: [1.03, 0.99, 1.02],
      filmicMix: 0.18,
    },
  };

  const VERT_SRC = `#version 300 es
  precision highp float;
  const vec2 POS[3] = vec2[3](
    vec2(-1.0, -1.0),
    vec2( 3.0, -1.0),
    vec2(-1.0,  3.0)
  );
  out vec2 vUv;
  void main() {
    vec2 p = POS[gl_VertexID];
    vUv = p * 0.5 + 0.5;
    gl_Position = vec4(p, 0.0, 1.0);
  }`;

  const BRIGHT_FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uSrc;
  uniform float uThreshold;
  uniform float uKnee;
  uniform float uHalationWarmth;

  void main() {
    // Flip Y once when sampling HTML Canvas texture
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    vec3 col = texture(uSrc, uv).rgb;
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float soft = clamp((luma - (uThreshold - uKnee)) / max(2.0 * uKnee, 0.001), 0.0, 1.0);
    soft = soft * soft * (3.0 - 2.0 * soft);
    float contrib = max(luma - uThreshold, 0.0) + soft * uKnee * 0.45;
    vec3 warmTint = mix(vec3(1.0), vec3(1.16, 0.96, 0.78), uHalationWarmth);
    fragColor = vec4(col * contrib * warmTint, 1.0);
  }`;

  const BLUR_FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uTex;
  uniform vec2 uDir;

  void main() {
    // 9-tap Gaussian kernel (sigma ~2.4)
    const float W0 = 0.204164;
    const float W1 = 0.180174;
    const float W2 = 0.123832;
    const float W3 = 0.066282;
    const float W4 = 0.027631;
    vec3 acc = texture(uTex, vUv).rgb * W0;
    acc += (texture(uTex, vUv + uDir * 1.4).rgb + texture(uTex, vUv - uDir * 1.4).rgb) * W1;
    acc += (texture(uTex, vUv + uDir * 3.1).rgb + texture(uTex, vUv - uDir * 3.1).rgb) * W2;
    acc += (texture(uTex, vUv + uDir * 5.0).rgb + texture(uTex, vUv - uDir * 5.0).rgb) * W3;
    acc += (texture(uTex, vUv + uDir * 7.2).rgb + texture(uTex, vUv - uDir * 7.2).rgb) * W4;
    fragColor = vec4(acc, 1.0);
  }`;

  const COMPOSITE_FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uSrc;
  uniform sampler2D uBloom;
  uniform float uEnabled;
  uniform vec2 uResolution;
  uniform float uSeed;
  uniform float uBloomStrength;
  uniform float uChromaAb;
  uniform float uGrain;
  uniform float uPaperRelief;
  uniform float uPaperScale;
  uniform float uVignetteStrength;
  uniform float uVignetteRadius;
  uniform float uContrast;
  uniform float uSaturation;
  uniform vec3 uLift;
  uniform vec3 uGain;
  uniform float uFilmicMix;
  uniform float uScanlineStrength;
  uniform float uScanlinePitch;

  // Deterministic high-quality hash (zero trig precision artifacts across GPUs)
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float paperHeight(vec2 px) {
    vec2 p = px * 0.22 * uPaperScale;
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    float n1 = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    // Fine laid rag weave
    float weave = sin(px.y * 0.85 * uPaperScale) * 0.18 + sin(px.x * 0.42 * uPaperScale) * 0.08;
    return n1 + weave * 0.25;
  }

  vec3 acesFilmic(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec2 srcUv = vec2(vUv.x, 1.0 - vUv.y);
    if (uEnabled < 0.5) {
      fragColor = vec4(texture(uSrc, srcUv).rgb, 1.0);
      return;
    }
    vec2 centered = vUv - 0.5;
    float r2 = dot(centered, centered);

    // 1. Optical Radial Chromatic Aberration (stronger near lens edges, zero at center!)
    vec2 caShift = centered * (uChromaAb * (0.35 + 2.4 * r2));
    float cr = texture(uSrc, clamp(srcUv + caShift, 0.0005, 0.9995)).r;
    float cg = texture(uSrc, srcUv).g;
    float cb = texture(uSrc, clamp(srcUv - caShift, 0.0005, 0.9995)).b;
    vec3 col = vec3(cr, cg, cb);

    // 2. Physical Screen-Blended Bloom & Halation
    vec3 bloom = texture(uBloom, vUv).rgb * uBloomStrength;
    col = 1.0 - (1.0 - col) * (1.0 - clamp(bloom, 0.0, 0.95));

    // 3. Tactile Paper / Fabric Micro-Normal Directional Relief
    if (uPaperRelief > 0.0001) {
      vec2 px = vUv * uResolution;
      float h0 = paperHeight(px);
      float hx = paperHeight(px + vec2(1.5, 0.0));
      float hy = paperHeight(px + vec2(0.0, 1.5));
      // Top-left raking gallery light dot-product
      float relief = ((h0 - hx) * 0.72 + (h0 - hy) * 0.69);
      float midMask = 0.35 + 0.65 * smoothstep(0.05, 0.85, dot(col, vec3(0.333)));
      col += vec3(relief * uPaperRelief * midMask);
    }

    // 4. Lift / Gain / Contrast / Saturation + Subtle Filmic Shoulder
    col = col * uGain + uLift;
    col = (col - 0.5) * uContrast + 0.5;
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, uSaturation);
    col = max(col, vec3(0.0));
    col = mix(col, acesFilmic(col * 1.04), uFilmicMix);

    // 5. Optical Cinema Vignette (natural cos^4 lens falloff)
    vec2 asp = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    float dist = length(centered * normalize(asp) * 1.414);
    float vig = smoothstep(uVignetteRadius, uVignetteRadius + 0.52, dist);
    col *= (1.0 - vig * uVignetteStrength);

    // 6. Luma-Weighted Deterministic Silver-Halide Film Grain
    if (uGrain > 0.0001) {
      vec2 gPx = floor(vUv * uResolution);
      float nA = hash12(gPx + vec2(uSeed * 17.31, uSeed * 43.17));
      float nB = hash12(gPx + vec2(uSeed * 91.73 + 5.1, uSeed * 19.41 + 9.7));
      // Triangular PDF grain (closer to physical film emulsion than uniform hash)
      float tri = (nA + nB) - 1.0;
      float gWeight = 1.0 - 0.55 * smoothstep(0.65, 1.0, luma);
      col += vec3(tri * uGrain * gWeight);
    }

    // 7. Optional Subtle 1980s CRT Phosphor Scanlines (phosphor bloom fills gaps on bright highlights)
    if (uScanlineStrength > 0.0001) {
      float pitch = max(uScanlinePitch, 2.0);
      float scan = 0.5 + 0.5 * sin(vUv.y * uResolution.y * 6.2831853 / pitch);
      float curLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float bloomMask = 1.0 - 0.58 * smoothstep(0.50, 0.96, curLuma);
      col *= 1.0 - (1.0 - scan) * uScanlineStrength * bloomMask;
    }

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error("CinemaPostFX shader compile error: " + log);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error("CinemaPostFX link error: " + log);
    }
    return prog;
  }

  function createTexture(gl, w, h, internalFmt = gl.RGBA8, fmt = gl.RGBA, type = gl.UNSIGNED_BYTE) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (w > 0 && h > 0) {
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, fmt, type, null);
    }
    return tex;
  }

  function createFBO(gl, w, h) {
    const tex = createTexture(gl, w, h);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fbo, tex, w, h };
  }

  class CinemaPostFX {
    constructor(opts = {}) {
      this.width = opts.width || 1920;
      this.height = opts.height || 1080;
      this.fps = opts.fps || 60;
      this.enabled = opts.enabled !== false;

      const presetName = opts.preset || "neutral";
      this.config = Object.assign({}, PRESETS.neutral, PRESETS[presetName] || {}, opts.overrides || {});

      this.canvas = opts.targetCanvas || document.createElement("canvas");
      this.canvas.width = this.width;
      this.canvas.height = this.height;

      this.gl = this.canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });

      this.isWebGL2 = Boolean(this.gl);
      if (this.isWebGL2) {
        this._initGL();
      } else {
        this.fallbackCtx = this.canvas.getContext("2d");
      }
    }

    _initGL() {
      const gl = this.gl;
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);

      this.progBright = createProgram(gl, VERT_SRC, BRIGHT_FRAG);
      this.progBlur = createProgram(gl, VERT_SRC, BLUR_FRAG);
      this.progComp = createProgram(gl, VERT_SRC, COMPOSITE_FRAG);

      this.srcTex = createTexture(gl, 0, 0);
      this.bw = Math.max(2, Math.floor(this.width / 2));
      this.bh = Math.max(2, Math.floor(this.height / 2));
      this.fboA = createFBO(gl, this.bw, this.bh);
      this.fboB = createFBO(gl, this.bw, this.bh);

      this.uBright = {
        uSrc: gl.getUniformLocation(this.progBright, "uSrc"),
        uThreshold: gl.getUniformLocation(this.progBright, "uThreshold"),
        uKnee: gl.getUniformLocation(this.progBright, "uKnee"),
        uHalationWarmth: gl.getUniformLocation(this.progBright, "uHalationWarmth"),
      };
      this.uBlur = {
        uTex: gl.getUniformLocation(this.progBlur, "uTex"),
        uDir: gl.getUniformLocation(this.progBlur, "uDir"),
      };
      this.uComp = {
        uSrc: gl.getUniformLocation(this.progComp, "uSrc"),
        uBloom: gl.getUniformLocation(this.progComp, "uBloom"),
        uEnabled: gl.getUniformLocation(this.progComp, "uEnabled"),
        uResolution: gl.getUniformLocation(this.progComp, "uResolution"),
        uSeed: gl.getUniformLocation(this.progComp, "uSeed"),
        uBloomStrength: gl.getUniformLocation(this.progComp, "uBloomStrength"),
        uChromaAb: gl.getUniformLocation(this.progComp, "uChromaAb"),
        uGrain: gl.getUniformLocation(this.progComp, "uGrain"),
        uPaperRelief: gl.getUniformLocation(this.progComp, "uPaperRelief"),
        uPaperScale: gl.getUniformLocation(this.progComp, "uPaperScale"),
        uVignetteStrength: gl.getUniformLocation(this.progComp, "uVignetteStrength"),
        uVignetteRadius: gl.getUniformLocation(this.progComp, "uVignetteRadius"),
        uContrast: gl.getUniformLocation(this.progComp, "uContrast"),
        uSaturation: gl.getUniformLocation(this.progComp, "uSaturation"),
        uLift: gl.getUniformLocation(this.progComp, "uLift"),
        uGain: gl.getUniformLocation(this.progComp, "uGain"),
        uFilmicMix: gl.getUniformLocation(this.progComp, "uFilmicMix"),
        uScanlineStrength: gl.getUniformLocation(this.progComp, "uScanlineStrength"),
        uScanlinePitch: gl.getUniformLocation(this.progComp, "uScanlinePitch"),
      };
    }

    setPreset(presetName, overrides = {}) {
      this.config = Object.assign({}, PRESETS.neutral, PRESETS[presetName] || {}, overrides);
    }

    render(sourceCanvas, frameIndex = 0, dynamicOverrides = null) {
      const cfg = dynamicOverrides ? Object.assign({}, this.config, dynamicOverrides) : this.config;

      if (!this.isWebGL2) {
        const c2d = this.fallbackCtx || this.canvas.getContext("2d");
        if (c2d) c2d.drawImage(sourceCanvas, 0, 0, this.width, this.height);
        return this.canvas;
      }

      const gl = this.gl;
      gl.bindVertexArray(this.vao);

      // Upload 2D canvas to GPU texture
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);

      if (!this.enabled) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.width, this.height);
        gl.useProgram(this.progComp);
        gl.uniform1i(this.uComp.uSrc, 0);
        gl.uniform1f(this.uComp.uEnabled, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return this.canvas;
      }

      // Pass 1: Bright extraction -> fboA
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboA.fbo);
      gl.viewport(0, 0, this.bw, this.bh);
      gl.useProgram(this.progBright);
      gl.uniform1i(this.uBright.uSrc, 0);
      gl.uniform1f(this.uBright.uThreshold, cfg.bloomThreshold);
      gl.uniform1f(this.uBright.uKnee, cfg.bloomKnee);
      gl.uniform1f(this.uBright.uHalationWarmth, cfg.halationWarmth);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Pass 2 & 3: Dual-iteration separable Gaussian bloom (fboA -> fboB -> fboA)
      gl.useProgram(this.progBlur);
      gl.uniform1i(this.uBlur.uTex, 0);
      for (let iter = 0; iter < 2; iter++) {
        const radiusMul = iter === 0 ? 1.0 : 2.1;
        // Horizontal
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboB.fbo);
        gl.bindTexture(gl.TEXTURE_2D, this.fboA.tex);
        gl.uniform2f(this.uBlur.uDir, radiusMul / this.bw, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        // Vertical
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboA.fbo);
        gl.bindTexture(gl.TEXTURE_2D, this.fboB.tex);
        gl.uniform2f(this.uBlur.uDir, 0.0, radiusMul / this.bh);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      // Pass 4: Master Cinema Composite -> Display Canvas
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      gl.useProgram(this.progComp);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
      gl.uniform1i(this.uComp.uSrc, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.fboA.tex);
      gl.uniform1i(this.uComp.uBloom, 1);
      gl.uniform1f(this.uComp.uEnabled, 1.0);

      const grainFps = Math.max(1, cfg.grainStepFps || 24);
      const grainStep = Math.floor((frameIndex / this.fps) * grainFps);

      gl.uniform2f(this.uComp.uResolution, this.width, this.height);
      gl.uniform1f(this.uComp.uSeed, (grainStep % 4096) + 1.0);
      gl.uniform1f(this.uComp.uBloomStrength, cfg.bloomStrength);
      gl.uniform1f(this.uComp.uChromaAb, cfg.chromaticAberration);
      gl.uniform1f(this.uComp.uGrain, cfg.grainStrength);
      gl.uniform1f(this.uComp.uPaperRelief, cfg.paperRelief);
      gl.uniform1f(this.uComp.uPaperScale, cfg.paperScale);
      gl.uniform1f(this.uComp.uVignetteStrength, cfg.vignetteStrength);
      gl.uniform1f(this.uComp.uVignetteRadius, cfg.vignetteRadius);
      gl.uniform1f(this.uComp.uContrast, cfg.contrast);
      gl.uniform1f(this.uComp.uSaturation, cfg.saturation);
      gl.uniform3f(this.uComp.uLift, cfg.liftRGB[0], cfg.liftRGB[1], cfg.liftRGB[2]);
      gl.uniform3f(this.uComp.uGain, cfg.gainRGB[0], cfg.gainRGB[1], cfg.gainRGB[2]);
      gl.uniform1f(this.uComp.uFilmicMix, cfg.filmicMix);
      gl.uniform1f(this.uComp.uScanlineStrength, cfg.scanlineStrength || 0.0);
      gl.uniform1f(this.uComp.uScanlinePitch, cfg.scanlinePitch || 4.0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return this.canvas;
    }

    dispose() {
      if (!this.isWebGL2) return;
      const gl = this.gl;
      gl.deleteTexture(this.srcTex);
      gl.deleteTexture(this.fboA.tex);
      gl.deleteTexture(this.fboB.tex);
      gl.deleteFramebuffer(this.fboA.fbo);
      gl.deleteFramebuffer(this.fboB.fbo);
      gl.deleteProgram(this.progBright);
      gl.deleteProgram(this.progBlur);
      gl.deleteProgram(this.progComp);
      gl.deleteVertexArray(this.vao);
    }
  }

  CinemaPostFX.PRESETS = PRESETS;
  global.CinemaPostFX = CinemaPostFX;
})(typeof window !== "undefined" ? window : globalThis);
