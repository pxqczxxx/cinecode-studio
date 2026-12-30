/**
 * CineCode Studio — fast_capture.mjs
 * 多进程并行 Chrome GPU 导演采集引擎
 *
 * 核心加速与画质升级：
 * 1. N 路并行 Headless Chrome Worker Pool（独立端口与缓存目录，同时录制全部章节/分镜）
 * 2. 原生硬件 D3D11 GPU 加速（--use-gl=angle --use-angle=d3d11 --enable-gpu-rasterization），单帧 ~47ms（比 SwiftShader 快 7.5x）
 * 3. 单次批量 CDP 帧驱动 + 0ms 睡眠（消除 Windows 15.6ms timer 颗粒浪费）+ optimizeForSpeed JPEG 直出
 * 4. 智能静态帧复用（holdFrame）：静态停留画面 0ms 直接复用上一帧缓冲写入 FFmpeg，零重复截图开销
 * 5. 24 核 libx264 -preset superfast -crf 15（407 fps 近无损中间成片，默认升级 30fps 丝滑帧率）
 * 6. 升级导演视觉反馈：矢量鼠标按压弹性缩放 + 双圈水波纹 + 点击目标按钮 0.6s 柔光聚焦框
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { findChrome, findFFmpeg } from "./env_paths.mjs";

export const CHROME = findChrome() || "chrome";
export const FFMPEG = findFFmpeg();

const sleep = ms => new Promise(r => setTimeout(r, ms));
export const ease = t => {
  t = Math.max(0, Math.min(1, t));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const lerp = (a, b, t) => a + (b - a) * ease(t);

export function toFileUrl(baseDir, relPath, qs = "") {
  const full = path.join(baseDir, relPath).replace(/\\/g, "/");
  const encoded = full.split("/").map((seg, i) => (i === 0 ? seg : encodeURIComponent(seg))).join("/");
  return `file:///${encoded}${qs}`;
}

class CDPClient {
  constructor(wsUrl) { this.wsUrl = wsUrl; this.id = 0; this.pending = new Map(); }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((res, rej) => {
      this.ws.addEventListener("open", res, { once: true });
      this.ws.addEventListener("error", rej, { once: true });
    });
    this.ws.addEventListener("message", ev => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { res, rej } = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? rej(new Error(m.error.message)) : res(m.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { try { this.ws.close(); } catch {} }
}

async function launchWorkerChrome({ port, profileDir, width, height, mode = "cpu" }) {
  fs.mkdirSync(profileDir, { recursive: true });
  const gpuFlags = mode === "gpu"
    ? ["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"]
    : mode === "swiftshader"
      ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
      : ["--disable-gpu"];

  const proc = spawn(CHROME, [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    `--window-size=${width},${height}`,
    "--hide-scrollbars",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--no-first-run",
    "--no-default-browser-check",
    ...gpuFlags,
    "about:blank"
  ], { stdio: "ignore" });

  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find(x => x.type === "page");
      if (page?.webSocketDebuggerUrl) return { proc, wsUrl: page.webSocketDebuggerUrl };
    } catch {}
    await sleep(150);
  }
  try { proc.kill(); } catch {}
  throw new Error(`Worker Chrome CDP failed on port ${port}`);
}

/**
 * Per-worker high-level browser director helper (injected with studio cursor, spotlight, badge, outro)
 */
class WorkerDriver {
  constructor(cdp, { pkgDir, width, height, dpr, fps, outroConfig }) {
    this.cdp = cdp;
    this.pkgDir = pkgDir;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.fps = fps;
    this.outroConfig = outroConfig || null;
    this.clicks = [];
    this.currentSceneId = "";
    this.dragActive = false;
  }

  async evalJS(body) {
    const res = await this.cdp.send("Runtime.evaluate", {
      expression: `(() => { ${body} })()`,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error("JS eval error: " + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
    }
    return res.result?.value;
  }

  async injectDirectorUI() {
    const oc = this.outroConfig || {
      kicker: "CineCode Studio · 演示项目",
      title: "免安装离线交互网页<br/>电脑 · 平板 · 希沃白板双击即用",
      sub: "精确物理方程驱动 · 暗夜录屏 / 白昼讲台双主题 · 内置开源免费商用字体",
      pill1: "全考纲离线交互合集",
      pill2: "承接全学段 / 全学科交互动画定制",
      accent: "#2ee6a6"
    };
    await this.evalJS(`
      if (!document.getElementById('__gwStyle')) {
        const st = document.createElement('style');
        st.id = '__gwStyle';
        st.textContent = \`
          #__gwCursor {
            position: fixed; left: 0; top: 0; width: 32px; height: 32px;
            pointer-events: none; z-index: 999999;
            transform: translate3d(-120px, -120px, 0) scale(1);
            transform-origin: 4px 2px;
            transition: transform 0.04s linear;
            filter: drop-shadow(0 4px 8px rgba(0,0,0,0.65));
            display: none; will-change: transform;
          }
          .__gwRipple {
            position: fixed; width: 24px; height: 24px; margin-left: -12px; margin-top: -12px;
            border-radius: 50%; border: 2.5px solid #2ee6a6;
            background: rgba(46, 230, 166, 0.24);
            pointer-events: none; z-index: 999998;
            animation: __gwRip 0.55s cubic-bezier(0.22,1,0.36,1) forwards;
          }
          .__gwRipple2 {
            position: fixed; width: 16px; height: 16px; margin-left: -8px; margin-top: -8px;
            border-radius: 50%; border: 2px solid #f5b841;
            pointer-events: none; z-index: 999997;
            animation: __gwRip 0.65s 0.06s cubic-bezier(0.22,1,0.36,1) forwards;
          }
          @keyframes __gwRip {
            0% { transform: scale(0.45); opacity: 1; }
            100% { transform: scale(3.5); opacity: 0; }
          }
          .__gwSpot {
            box-shadow: 0 0 0 3px rgba(46, 230, 166, 0.85), 0 0 18px rgba(46, 230, 166, 0.45) !important;
          }
          #__gwBadge {
            position: fixed; top: 18px; right: 24px; z-index: 999990;
            padding: 9px 18px; border-radius: 10px;
            background: rgba(6, 12, 24, 0.90);
            border: 1.5px solid rgba(46, 230, 166, 0.65);
            color: #f8fafc; font-family: "Gewu Sans", "Noto Sans SC", sans-serif;
            font-size: 17px; font-weight: 700; letter-spacing: 0.02em;
            box-shadow: 0 10px 28px rgba(0,0,0,0.48);
            display: none; pointer-events: none;
          }
          #__gwOutro {
            position: fixed; inset: 0; z-index: 999995;
            background: rgba(5, 9, 18, 0.86);
            backdrop-filter: blur(8px);
            display: none; align-items: center; justify-content: center;
            font-family: "Gewu Sans", "Noto Sans SC", sans-serif;
          }
        \`;
        document.head.appendChild(st);
      }
      if (!document.getElementById('__gwCursor')) {
        const d = document.createElement('div');
        d.id = '__gwCursor';
        d.innerHTML = '<svg viewBox="0 0 28 28" width="32" height="32"><path d="M4 2 L4 23 L10 17.5 L14.5 25.5 L18 23.8 L13.5 16 L21.5 16 Z" fill="#ffffff" stroke="#08101e" stroke-width="2" stroke-linejoin="round"/></svg>';
        document.body.appendChild(d);
      }
      if (!document.getElementById('__gwBadge')) {
        const b = document.createElement('div');
        b.id = '__gwBadge';
        document.body.appendChild(b);
      }
      if (!document.getElementById('__gwOutro')) {
        const o = document.createElement('div');
        o.id = '__gwOutro';
        o.innerHTML = \`
          <div style="text-align:center;max-width:1120px;padding:48px 56px;border-radius:20px;background:rgba(12,20,36,0.96);border:1.5px solid ${oc.accent}88;box-shadow:0 26px 68px rgba(0,0,0,0.68);">
            <div style="display:inline-block;padding:6px 16px;border-radius:8px;background:rgba(245,184,65,0.16);border:1px solid rgba(245,184,65,0.5);color:#f5b841;font-size:18px;font-weight:700;margin-bottom:18px;">${oc.kicker}</div>
            <div style="font-size:44px;font-weight:800;color:#f8fbff;line-height:1.32;margin-bottom:18px;">${oc.title}</div>
            <div style="font-size:23px;color:#93a8c4;margin-bottom:28px;">${oc.sub}</div>
            <div style="display:inline-flex;gap:16px;flex-wrap:wrap;justify-content:center;">
              <span style="padding:10px 22px;border-radius:10px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.45);color:#e0f4ff;font-size:20px;font-weight:600;">${oc.pill1}</span>
              <span style="padding:10px 22px;border-radius:10px;background:rgba(46,230,166,0.14);border:1px solid rgba(46,230,166,0.45);color:#d1fae5;font-size:20px;font-weight:600;">${oc.pill2}</span>
            </div>
          </div>\`;
        document.body.appendChild(o);
      }
    `);
  }

  async goto(relPath, qs = "", { hideScroll = true, injectUI = true, theme = null } = {}) {
    if (this.dragActive) {
      this.dragActive = false;
      await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 500, y: 360, button: "left", clickCount: 1 });
    }
    await this.cdp.send("Page.navigate", { url: toFileUrl(this.pkgDir, relPath, qs) });
    await sleep(420);
    await this.cdp.send("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true });
    await this.evalJS(`
      ${theme ? `localStorage.setItem('gewu_phys_theme', ${JSON.stringify(theme)}); document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme)});` : ""}
      ${hideScroll ? "document.documentElement.style.overflow='hidden'; document.body.style.overflow='hidden';" : ""}
      window.scrollTo(0, 0);
      window.dispatchEvent(new Event('resize'));
    `);
    await sleep(100);
    if (injectUI) await this.injectDirectorUI();
  }

  async getRect(selector) {
    return this.evalJS(`
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5, left: r.left, width: r.width, top: r.top, height: r.height };
    `);
  }

  /** Single-roundtrip batched frame update: cursor + range sliders + scroll + badge + outro + custom JS */
  async batch({ cursor, ranges, scrollY, badge, outroOpacity, js, clickSelector, clickFrame }) {
    const ops = [];
    if (ranges) {
      for (const [id, val] of Object.entries(ranges)) {
        ops.push(`{ const el = document.getElementById(${JSON.stringify(id)}); if (el) { el.value = String(${val}); el.dispatchEvent(new Event('input', { bubbles: true })); } }`);
      }
    }
    if (typeof scrollY === "number") {
      ops.push(`window.scrollTo(0, ${Math.round(scrollY)});`);
    }
    if (typeof badge === "string") {
      ops.push(`{ const b = document.getElementById('__gwBadge'); if (b) { b.textContent = ${JSON.stringify(badge)}; b.style.display = ${badge ? "'block'" : "'none'"}; } }`);
    }
    if (typeof outroOpacity === "number") {
      ops.push(`{ const o = document.getElementById('__gwOutro'); if (o) { o.style.display = ${outroOpacity > 0 ? "'flex'" : "'none'"}; o.style.opacity = '${outroOpacity.toFixed(3)}'; } }`);
    }
    if (clickSelector) {
      ops.push(`{
        const el = document.querySelector(${JSON.stringify(clickSelector)});
        if (el) {
          el.classList.add('__gwSpot');
          setTimeout(() => el.classList.remove('__gwSpot'), 620);
          el.click();
        }
      }`);
    }
    if (cursor) {
      const sc = cursor.press ? 0.82 : 1.0;
      ops.push(`{
        const c = document.getElementById('__gwCursor');
        if (c) {
          c.style.display = ${cursor.visible === false ? "'none'" : "'block'"};
          c.style.transform = 'translate3d(' + ${Number(cursor.x).toFixed(1)} + 'px,' + ${Number(cursor.y).toFixed(1)} + 'px,0) scale(${sc})';
        }
      }`);
      if (cursor.ripple) {
        if (typeof clickFrame === "number") {
          this.clicks.push({ scene: this.currentSceneId, t: +(clickFrame / this.fps).toFixed(3) });
        }
        ops.push(`{
          const r1 = document.createElement('div'); r1.className = '__gwRipple';
          r1.style.left = '${Number(cursor.x).toFixed(1)}px'; r1.style.top = '${Number(cursor.y).toFixed(1)}px';
          const r2 = document.createElement('div'); r2.className = '__gwRipple2';
          r2.style.left = '${Number(cursor.x).toFixed(1)}px'; r2.style.top = '${Number(cursor.y).toFixed(1)}px';
          document.body.appendChild(r1); document.body.appendChild(r2);
          setTimeout(() => { r1.remove(); r2.remove(); }, 700);
        }`);
      }
    }
    if (js) ops.push(js);
    if (ops.length > 0) await this.evalJS(ops.join("\n"));
  }

  async dragTo(x, y, { active = true } = {}) {
    if (active && !this.dragActive) {
      this.dragActive = true;
      await this.cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    } else if (active && this.dragActive) {
      await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "left", buttons: 1 });
    } else if (!active && this.dragActive) {
      this.dragActive = false;
      await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    }
  }
}

/**
 * Run a list of independent scene definitions across an N-worker parallel Chrome GPU pool!
 *
 * Each scene item: { id, dur, run: async (drv, ctx) => ... }
 * Or frame-based: { id, dur, setup?: async (drv) => state, onFrame: async (drv, f, u, totalFrames, state) => ({ hold?: boolean } | void) }
 */
export async function runParallelCapture({
  pkgDir,
  clipsDir,
  profileRoot,
  scenes,
  width = 1600,
  height = 900,
  dpr = 1.2,
  fps = 30,
  gpuConcurrency = 2,
  cpuConcurrency = 6,
  basePort = 9310,
  format = "jpeg",
  quality = 90,
  outroConfig = null,
  clicksOutPath = null
}) {
  fs.mkdirSync(clipsDir, { recursive: true });
  const tAll = performance.now();
  const outW = Math.round(width * dpr);
  const outH = Math.round(height * dpr);

  const gpuQueue = scenes.filter(s => s.gpu === true);
  const cpuQueue = scenes.filter(s => !s.gpu);
  const gpuWorkers = Math.min(gpuConcurrency, gpuQueue.length);
  const cpuWorkers = Math.min(cpuConcurrency, cpuQueue.length);

  console.log(`\n[HETEROGENEOUS CAPTURE ENGINE] ${scenes.length} scenes | ${gpuWorkers} RTX-GPU workers (${gpuQueue.length} 3D/DOM scenes) + ${cpuWorkers} CPU-Skia workers (${cpuQueue.length} 2D scenes) | ${outW}x${outH} @ ${fps}fps`);

  let gpuIdx = 0, cpuIdx = 0;
  const allClicks = [];
  let totalFramesRendered = 0;
  let totalFramesHeld = 0;

  async function runPoolWorker(poolType, workerNum, portOffset) {
    const port = basePort + portOffset;
    const tag = `${poolType.toUpperCase()}${workerNum}`;
    const profileDir = path.join(profileRoot, `${poolType}_${workerNum}`);
    const { proc, wsUrl } = await launchWorkerChrome({ port, profileDir, width, height, mode: poolType });
    const cdp = new CDPClient(wsUrl);
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width, height, deviceScaleFactor: dpr, mobile: false
    });

    const drv = new WorkerDriver(cdp, { pkgDir, width, height, dpr, fps, outroConfig });

    try {
      while (true) {
        let sc = null;
        if (poolType === "gpu") {
          if (gpuIdx < gpuQueue.length) sc = gpuQueue[gpuIdx++];
          else if (cpuIdx < cpuQueue.length) sc = cpuQueue[cpuIdx++]; // Work-stealing: idle RTX GPU helps finish any remaining 2D scene!
        } else {
          if (cpuIdx < cpuQueue.length) sc = cpuQueue[cpuIdx++];
        }
        if (!sc) break;

        drv.currentSceneId = sc.id;
        drv.clicks = [];
        const totalFrames = Math.round(sc.dur * fps);
        const outMp4 = path.join(clipsDir, `${sc.id}.mp4`);
        const tSc = performance.now();

        const state = sc.setup ? (await sc.setup(drv)) : {};

        const ff = spawn(FFMPEG, [
          "-y", "-loglevel", "error",
          "-f", "image2pipe",
          "-vcodec", format === "png" ? "png" : "mjpeg",
          "-r", String(fps),
          "-i", "pipe:0",
          "-c:v", "libx264", "-preset", "superfast", "-crf", "15", "-pix_fmt", "yuv420p",
          outMp4
        ], { stdio: ["pipe", "inherit", "inherit"] });
        const ffDone = new Promise((res, rej) => ff.on("close", c => c === 0 ? res() : rej(new Error(`ffmpeg ${sc.id} exited ${c}`))));

        let lastBuf = null;
        let held = 0;

        for (let f = 0; f < totalFrames; f++) {
          const u = totalFrames > 1 ? f / (totalFrames - 1) : 0;
          const res = sc.onFrame ? await sc.onFrame(drv, f, u, totalFrames, state) : null;
          let buf;
          if (res && res.hold && lastBuf) {
            buf = lastBuf;
            held++;
          } else {
            const shot = await cdp.send("Page.captureScreenshot", {
              format,
              ...(format === "jpeg" ? { quality, optimizeForSpeed: true } : {})
            });
            buf = Buffer.from(shot.data, "base64");
            lastBuf = buf;
          }
          if (!ff.stdin.write(buf)) {
            await new Promise(r => ff.stdin.once("drain", r));
          }
        }

        if (drv.dragActive) {
          await drv.dragTo(500, 360, { active: false });
        }

        ff.stdin.end();
        await ffDone;

        totalFramesRendered += totalFrames;
        totalFramesHeld += held;
        allClicks.push(...drv.clicks);

        const elapsed = (performance.now() - tSc) / 1000;
        const kb = (fs.statSync(outMp4).size / 1024).toFixed(1);
        console.log(`  [${tag}] ${sc.id.padEnd(20)} | ${totalFrames}f (${held} held) in ${elapsed.toFixed(1)}s (${(totalFrames / elapsed).toFixed(1)} fps) | ${kb} KB`);
      }
    } finally {
      cdp.close();
      try { proc.kill(); } catch {}
    }
  }

  const tasks = [];
  for (let i = 0; i < gpuWorkers; i++) tasks.push(runPoolWorker("gpu", i, i));
  for (let i = 0; i < cpuWorkers; i++) tasks.push(runPoolWorker("cpu", i, gpuWorkers + i));
  await Promise.all(tasks);

  if (clicksOutPath) {
    fs.writeFileSync(clicksOutPath, JSON.stringify(allClicks, null, 2), "utf8");
  }

  const totalSec = (performance.now() - tAll) / 1000;
  console.log(`\n[FAST CAPTURE DONE] ${totalFramesRendered} frames (${totalFramesHeld} smart-held) in ${totalSec.toFixed(2)}s -> ${(totalFramesRendered / totalSec).toFixed(1)} effective FPS!`);
  return { totalSec, totalFramesRendered, totalFramesHeld, clicks: allClicks };
}
