r"""
Antigravity Studio v3.0 — Dynamic Craft QC & Anchored Critique Pack (`qc_pack.py`)
===================================================================================
Solves the v3.0 "99-Point Engineering QA Inflation" & "Static Blindspot" failures.
100% Pure Python stdlib + Pillow + NumPy + FFmpeg + local RTX Chrome GPU (ZERO Playwright!).

For ANY HTML scene (`window.renderFrame(fi)` / `window.renderTime(t)`) OR rendered MP4:
  1. Exports crisp Start / Mid / End 2x-inspection PNGs (`qc_2x_start.png`, `qc_2x_mid.png`, `qc_2x_end.png`)
     + labeled 3-up horizontal strip (`qc_triplet_strip.jpg`)
  2. Exports a **390px Real Mobile-Screen Silent 3-Second Test** (`qc_mobile_390px.png`, 2x Retina 780px phone
     frame with authentic Douyin/XHS safe-zone & UI-icon overlays so visual clutter jumps out immediately)
  3. Exports an **8fps Lightweight Motion Preview** (`qc_motion_8fps.webp`) + 8-frame progression contact grid
     (`qc_motion_strip_8fps.jpg`) so stiff/dead-hold "fake animations" are caught BEFORE shot sign-off
  4. Exports an **Anchored Side-by-Side Comparison Board** (`qc_anchored_compare.jpg`) placing
     [Look-Dev Hero Anchor] | [Current Shot Mid] | [Master Reference (optional)] + extracted palette bars
  5. Computes objective telemetry (`qc_metrics.json`): temporal motion MAD, dead-hold flag, negative-space
     breathing estimate, edge-clutter score, luma clipping check, and prints the v3.0 Anchored Rubric!

Usage:
  python core/qc_pack.py --html <scene.html> --start 0 --end 8 --w 1920 --h 1080 --out <dir>
  python core/qc_pack.py --mp4 <shot.mp4> --lookdev <hero.png> --master-ref <ref.jpg> --out <dir>
"""
from __future__ import annotations

import argparse
import http.server
import json
import math
import os
import secrets
import shutil
import subprocess
import sys
import threading
import time
import urllib.parse
from pathlib import Path
from typing import Optional

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

_STUDIO_ROOT = Path(__file__).resolve().parents[1]
if str(_STUDIO_ROOT) not in sys.path:
    sys.path.insert(0, str(_STUDIO_ROOT))
from core.env_paths import WORKSPACE_ROOT, find_chrome, find_ffmpeg, find_ffprobe, find_font  # noqa: E402

CHROME_EXE = Path(find_chrome() or "chrome")
FFMPEG = find_ffmpeg()
FFPROBE = find_ffprobe()

OFL_SANS = find_font("ofl_ass/NotoSansSC-Bold.otf")
OFL_SERIF = find_font("NotoSerifSC-VF.ttf")

QC_HARNESS_HTML = r"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  html, body { width:100vw; height:100vh; overflow:hidden; background:#000; }
  iframe { border:0; display:block; }
</style>
</head>
<body>
<iframe id="stageFrame"></iframe>
<script>
(async function () {
  const qs = new URLSearchParams(location.search);
  const token = qs.get("token");
  const target = qs.get("target");
  const W = parseInt(qs.get("w") || "1920", 10);
  const H = parseInt(qs.get("h") || "1080", 10);
  const FPS = parseFloat(qs.get("fps") || "60");
  const frames = (qs.get("frames") || "0").split(",").map(s => parseInt(s, 10));
  const names = (qs.get("names") || "f0.png").split(",");

  async function reportError(msg) {
    try {
      await fetch(`/__qc_error?token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: String(msg) }),
      });
    } catch (_) {}
  }

  window.addEventListener("error", e => reportError(e.message || e.error));
  window.addEventListener("unhandledrejection", e => reportError(e.reason));

  const iframe = document.getElementById("stageFrame");
  iframe.style.width = W + "px";
  iframe.style.height = H + "px";

  const loaded = new Promise((resolve, reject) => {
    iframe.onload = () => resolve();
    iframe.onerror = () => reject(new Error("Failed to load target HTML: " + target));
  });
  iframe.src = target;
  await loaded;

  const cw = iframe.contentWindow;
  const cd = iframe.contentDocument;

  // Wait for custom fonts & renderFrame readiness (up to 10s)
  const t0 = performance.now();
  while (typeof cw.renderFrame !== "function" && typeof cw.renderTime !== "function") {
    if (performance.now() - t0 > 10000) {
      await reportError("Target HTML exposes neither window.renderFrame(fi) nor window.renderTime(sec).");
      return;
    }
    await new Promise(r => setTimeout(r, 40));
  }
  if (cd.fonts && cd.fonts.ready) {
    await Promise.race([cd.fonts.ready, new Promise(r => setTimeout(r, 4000))]);
  }
  if (typeof cw.qcReady === "function") {
    await cw.qcReady();
  }
  // Wait for any <img> elements to decode
  const imgs = Array.from(cd.querySelectorAll("img"));
  await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })));

  function pickOutputCanvas() {
    if (cw.STUDIO_OUTPUT_CANVAS instanceof cw.HTMLCanvasElement) return cw.STUDIO_OUTPUT_CANVAS;
    const explicit = cd.querySelector('canvas[data-output="true"]');
    if (explicit) return explicit;
    const all = Array.from(cd.querySelectorAll("canvas")).filter(c => {
      const st = cw.getComputedStyle(c);
      return st.display !== "none" && st.visibility !== "hidden" && c.width > 0 && c.height > 0;
    });
    if (all.length === 0) return cd.querySelector("canvas");
    // Prefer highest-order visible canvas (e.g. WebGL2 post canvas stacked atop source 2D canvas)
    return all[all.length - 1];
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error("canvas.toBlob returned null")), "image/png");
    });
  }

  try {
    for (let i = 0; i < frames.length; i++) {
      const fi = frames[i];
      if (typeof cw.renderFrame === "function") {
        await cw.renderFrame(fi);
      } else {
        await cw.renderTime(fi / FPS);
      }
      // Allow GPU pass commit
      await new Promise(r => requestAnimationFrame(() => r()));
      const canvas = pickOutputCanvas();
      if (!canvas) throw new Error("No <canvas> found in target HTML");
      const blob = await canvasToBlob(canvas);
      const buf = await blob.arrayBuffer();
      const resp = await fetch(`/__qc_upload?token=${encodeURIComponent(token)}&name=${encodeURIComponent(names[i])}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: buf,
      });
      if (!resp.ok) throw new Error("Upload failed for " + names[i]);
    }
    const canvas = pickOutputCanvas();
    await fetch(`/__qc_done?token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        captured: frames.length,
        canvasW: canvas ? canvas.width : W,
        canvasH: canvas ? canvas.height : H,
        isWebGL: !!(cw.STUDIO_POST_WEBGL2),
      }),
    });
  } catch (err) {
    await reportError(err && err.stack ? err.stack : String(err));
  }
})();
</script>
</body>
</html>
"""


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    # Diagnostic-overlay-only OS CJK fallback when optional OFL fonts are not downloaded yet
    os_fallbacks: list[Path] = []
    if sys.platform == "win32":
        windir = Path(os.environ.get("WINDIR", "Windows")) / "Fonts"
        os_fallbacks = [windir / "msyh.ttc", windir / "simhei.ttf", windir / "arial.ttf"]
    elif sys.platform == "darwin":
        os_fallbacks = [Path("/System/Library/Fonts/PingFang.ttc"), Path("/System/Library/Fonts/STHeiti Medium.ttc")]
    else:
        os_fallbacks = [
            Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
            Path("/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc"),
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
        ]
    for cand in (OFL_SANS, OFL_SERIF, *os_fallbacks):
        if cand.exists():
            try:
                return ImageFont.truetype(str(cand), size)
            except OSError:
                pass
    return ImageFont.load_default()


class _CaptureState:
    def __init__(self, token: str, out_dir: Path, serve_root: Path):
        self.token = token
        self.out_dir = out_dir
        self.serve_root = serve_root
        self.lock = threading.Lock()
        self.done_payload: Optional[dict] = None
        self.errors: list[dict] = []
        self.event = threading.Event()


class _QCServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True

    def __init__(self, addr, handler_cls, state: _CaptureState):
        super().__init__(addr, handler_cls)
        self.qc_state = state


class _QCHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WORKSPACE_ROOT), **kwargs)

    def log_message(self, format, *args):
        pass

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/__qc_harness.html":
            data = QC_HARNESS_HTML.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)
        st: _CaptureState = self.server.qc_state
        if (qs.get("token") or [""])[0] != st.token:
            self.send_response(403)
            self.end_headers()
            return
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else b""

        if parsed.path == "/__qc_upload":
            name = os.path.basename(qs["name"][0])
            (st.out_dir / name).write_bytes(body)
            self.send_response(200)
            self.send_header("Content-Length", "2")
            self.end_headers()
            self.wfile.write(b"OK")
            return

        if parsed.path == "/__qc_done":
            with st.lock:
                st.done_payload = json.loads(body.decode("utf-8"))
                st.event.set()
            self.send_response(200)
            self.send_header("Content-Length", "2")
            self.end_headers()
            self.wfile.write(b"OK")
            return

        if parsed.path == "/__qc_error":
            with st.lock:
                st.errors.append(json.loads(body.decode("utf-8")) if body else {"message": "unknown"})
                st.event.set()
            self.send_response(200)
            self.send_header("Content-Length", "2")
            self.end_headers()
            self.wfile.write(b"OK")
            return

        self.send_response(404)
        self.end_headers()


def _safe_rmtree(p: Path):
    if not p.exists():
        return
    for _ in range(5):
        try:
            shutil.rmtree(p, ignore_errors=False)
            return
        except OSError:
            time.sleep(0.2)
    shutil.rmtree(p, ignore_errors=True)


def capture_html_frames(
    html_path: Path,
    frame_pairs: list[tuple[int, str]],
    out_dir: Path,
    w: int,
    h: int,
    fps: float,
    query: str = "",
    timeout_s: float = 90.0,
) -> dict:
    """Captures exact frames from any HTML scene under WORKSPACE_ROOT using RTX GPU headless Chrome."""
    html_abs = html_path.resolve()
    try:
        rel_url = "/" + html_abs.relative_to(WORKSPACE_ROOT.resolve()).as_posix()
    except ValueError as exc:
        raise ValueError(f"HTML file must live under {WORKSPACE_ROOT}: {html_abs}") from exc
    if query:
        rel_url = f"{rel_url}?{query.lstrip('?')}"

    out_dir.mkdir(parents=True, exist_ok=True)
    token = secrets.token_hex(10)
    tmp_prof = out_dir / f"_qc_chrome_{token[:6]}"
    state = _CaptureState(token=token, out_dir=out_dir, serve_root=WORKSPACE_ROOT)
    server = _QCServer(("127.0.0.1", 0), _QCHandler, state)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()

    frames_param = ",".join(str(f) for f, _ in frame_pairs)
    names_param = ",".join(n for _, n in frame_pairs)
    url = (
        f"http://127.0.0.1:{port}/__qc_harness.html"
        f"?token={token}&target={urllib.parse.quote(rel_url)}"
        f"&w={w}&h={h}&fps={fps}"
        f"&frames={urllib.parse.quote(frames_param)}&names={urllib.parse.quote(names_param)}"
    )

    tmp_prof.mkdir(parents=True, exist_ok=True)
    proc = subprocess.Popen(
        [
            str(CHROME_EXE),
            "--headless=new",
            "--enable-gpu",
            "--use-gl=angle",
            "--use-angle=d3d11",
            "--ignore-gpu-blocklist",
            "--enable-accelerated-2d-canvas",
            "--disable-background-timer-throttling",
            "--disable-renderer-backgrounding",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-extensions",
            f"--window-size={w},{h}",
            f"--user-data-dir={tmp_prof}",
            url,
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        deadline = time.perf_counter() + timeout_s
        while time.perf_counter() < deadline:
            state.event.wait(timeout=0.4)
            with state.lock:
                if state.errors:
                    raise RuntimeError(f"Chrome QC capture failed: {state.errors}")
                if state.done_payload is not None:
                    return state.done_payload
                state.event.clear()
        raise TimeoutError(f"Chrome QC capture timed out after {timeout_s:.1f}s")
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=3.0)
            except subprocess.TimeoutExpired:
                proc.kill()
        server.shutdown()
        server.server_close()
        _safe_rmtree(tmp_prof)


def probe_mp4(mp4_path: Path) -> tuple[int, int, float, float]:
    raw = subprocess.check_output([
        FFPROBE, "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate:format=duration",
        "-of", "json", str(mp4_path),
    ]).decode("utf-8")
    data = json.loads(raw)
    st = data["streams"][0]
    w, h = int(st["width"]), int(st["height"])
    num, den = st["r_frame_rate"].split("/")
    fps = float(num) / max(float(den), 1.0)
    dur = float(data["format"]["duration"])
    return w, h, fps, dur


def capture_mp4_frames(mp4_path: Path, times_and_names: list[tuple[float, str]], out_dir: Path, max_seek_s: Optional[float] = None):
    out_dir.mkdir(parents=True, exist_ok=True)
    for t_sec, name in times_and_names:
        safe_t = max(0.0, t_sec)
        if max_seek_s is not None:
            safe_t = min(safe_t, max_seek_s)
        subprocess.check_call([
            FFMPEG, "-y", "-loglevel", "error",
            "-ss", f"{safe_t:.4f}", "-i", str(mp4_path),
            "-frames:v", "1", str(out_dir / name),
        ])


# ================= OBJECTIVE CRAFT TELEMETRY =================
def analyze_frame_metrics(img_path: Path) -> dict:
    im = Image.open(img_path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)
    luma = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]

    # Measure structural clutter on a denoised 320px-wide thumbnail so fine film grain & rag paper
    # fibers don't falsely trigger "crowded" while real shapes/text/busy objects register accurately!
    thumb_w = 320
    thumb_h = max(32, int(round(thumb_w * im.height / max(im.width, 1))))
    t_arr = np.asarray(im.resize((thumb_w, thumb_h), Image.Resampling.BOX), dtype=np.float32)
    t_luma = 0.2126 * t_arr[:, :, 0] + 0.7152 * t_arr[:, :, 1] + 0.0722 * t_arr[:, :, 2]

    gx = np.abs(t_luma[:, 1:] - t_luma[:, :-1])
    gy = np.abs(t_luma[1:, :] - t_luma[:-1, :])
    grad = np.zeros_like(t_luma)
    grad[:, :-1] += gx
    grad[:-1, :] += gy

    # Divide into 16x9 macro-cells to measure calm negative-space ratio vs busy focal regions
    grid_c = 16
    grid_r = max(9, int(round(grid_c * thumb_h / thumb_w)))
    bh = max(1, thumb_h // grid_r)
    bw = max(1, thumb_w // grid_c)
    cropped = grad[: bh * grid_r, : bw * grid_c].reshape(grid_r, bh, grid_c, bw).mean(axis=(1, 3))
    breathing_ratio = float(np.mean(cropped < 12.0))
    edge_density = float(np.mean(grad > 20.0))

    return {
        "width": im.width,
        "height": im.height,
        "mean_luma": round(float(luma.mean()), 2),
        "p05_luma": round(float(np.percentile(luma, 5)), 2),
        "p95_luma": round(float(np.percentile(luma, 95)), 2),
        "pct_black_crush": round(float(np.mean(luma < 4.0) * 100.0), 2),
        "pct_white_clip": round(float(np.mean(luma > 251.0) * 100.0), 2),
        "edge_density_pct": round(edge_density * 100.0, 2),
        "breathing_space_pct": round(breathing_ratio * 100.0, 2),
        "breathing_pass_ge_35pct": breathing_ratio >= 0.35,
    }


def compute_motion_mad(frame_paths: list[Path], sample_fps: float) -> dict:
    if len(frame_paths) < 2:
        return {"mean_mad": 0.0, "min_mad": 0.0, "max_mad": 0.0, "max_dead_hold_s": 0.0, "dead_hold_warning": False}
    prev = np.asarray(Image.open(frame_paths[0]).convert("RGB").resize((240, 135), Image.Resampling.BOX), dtype=np.float32)
    mads = []
    cur_dead = 0
    max_dead = 0
    for p in frame_paths[1:]:
        cur = np.asarray(Image.open(p).convert("RGB").resize((240, 135), Image.Resampling.BOX), dtype=np.float32)
        mad = float(np.mean(np.abs(cur - prev)))
        mads.append(mad)
        if mad < 0.75:
            cur_dead += 1
            max_dead = max(max_dead, cur_dead)
        else:
            cur_dead = 0
        prev = cur
    max_dead_s = max_dead / max(sample_fps, 1.0)
    return {
        "mean_mad": round(float(np.mean(mads)), 3),
        "min_mad": round(float(np.min(mads)), 3),
        "max_mad": round(float(np.max(mads)), 3),
        "max_dead_hold_s": round(max_dead_s, 2),
        "dead_hold_warning": max_dead_s >= 1.5,
    }


def extract_dominant_swatches(img: Image.Image, n: int = 5) -> list[tuple[int, int, int]]:
    q = img.convert("RGB").resize((160, 90)).quantize(colors=n, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[: n * 3]
    return [(pal[i], pal[i + 1], pal[i + 2]) for i in range(0, len(pal), 3)]


# ================= VISUAL QC PACK COMPOSITORS =================
def build_triplet_strip(paths: list[tuple[str, Path]], out_jpg: Path, metrics_mid: dict):
    imgs = [(lbl, Image.open(p).convert("RGB")) for lbl, p in paths]
    cell_w = 780
    ratio = imgs[0][1].height / max(imgs[0][1].width, 1)
    cell_h = int(round(cell_w * ratio))
    pad = 24
    header_h = 68
    footer_h = 44
    W = pad * 4 + cell_w * 3
    H = header_h + cell_h + footer_h + pad

    board = Image.new("RGB", (W, H), (16, 19, 24))
    draw = ImageDraw.Draw(board)
    f_hdr = load_font(22)
    f_lbl = load_font(18)

    status = "BREATHING OK" if metrics_mid["breathing_pass_ge_35pct"] else "CROWDED (<35%)"
    draw.text(
        (pad, 20),
        f"ANTIGRAVITY QC v3.0  //  START · MID · END 2x TRIPLET   |   "
        f"Breathing: {metrics_mid['breathing_space_pct']}% ({status})   |   "
        f"Luma: {metrics_mid['mean_luma']} (P05:{metrics_mid['p05_luma']} P95:{metrics_mid['p95_luma']})",
        fill=(242, 236, 224),
        font=f_hdr,
    )

    for idx, (lbl, im) in enumerate(imgs):
        x = pad + idx * (cell_w + pad)
        y = header_h
        resized = im.resize((cell_w, cell_h), Image.Resampling.LANCZOS)
        board.paste(resized, (x, y))
        draw.rectangle([x, y, x + cell_w - 1, y + cell_h - 1], outline=(72, 82, 98), width=2)
        draw.text((x + 6, y + cell_h + 10), lbl, fill=(240, 168, 60), font=f_lbl)

    board.save(out_jpg, quality=92, subsampling=0)


def build_mobile_390px_mockup(mid_img_path: Path, out_png: Path, label: str = ""):
    """
    Generates a real-scale 390px Retina (780px pixel width) phone silent-3s preview
    with authentic Douyin / Xiaohongshu UI chrome & danger-zone guide overlays.
    """
    src = Image.open(mid_img_path).convert("RGB")
    is_portrait = src.height >= src.width

    phone_w = 780   # 390pt @ 2x Retina
    phone_h = 1688  # 844pt @ 2x Retina (iPhone 14/15/16 viewport)
    bezel = 26
    canvas_w = phone_w + bezel * 2 + 440  # Extra right-side checklist margin
    canvas_h = phone_h + bezel * 2 + 80

    bg = Image.new("RGBA", (canvas_w, canvas_h), (14, 17, 22, 255))
    draw = ImageDraw.Draw(bg)

    px0, py0 = bezel + 24, bezel + 40
    # Phone chassis frame
    draw.rounded_rectangle(
        [px0 - 12, py0 - 12, px0 + phone_w + 12, py0 + phone_h + 12],
        radius=54, fill=(28, 32, 40, 255), outline=(92, 102, 118, 255), width=3,
    )
    # Screen viewport
    screen = Image.new("RGBA", (phone_w, phone_h), (6, 8, 12, 255))
    if is_portrait:
        scale = max(phone_w / src.width, phone_h / src.height)
        nw, nh = int(round(src.width * scale)), int(round(src.height * scale))
        fit = src.resize((nw, nh), Image.Resampling.LANCZOS)
        ox = (nw - phone_w) // 2
        oy = (nh - phone_h) // 2
        screen.paste(fit.crop((ox, oy, ox + phone_w, oy + phone_h)).convert("RGBA"), (0, 0))
    else:
        # 16:9 video in portrait feed (like Douyin/XHS horizontal video card)
        nw = phone_w
        nh = int(round(phone_w * src.height / src.width))
        fit = src.resize((nw, nh), Image.Resampling.LANCZOS).convert("RGBA")
        screen.paste(fit, (0, int(phone_h * 0.28)))

    ov = Image.new("RGBA", (phone_w, phone_h), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    f_ui = load_font(22)
    f_sm = load_font(18)

    # Top status bar & Dynamic Island pill
    od.rounded_rectangle([phone_w // 2 - 96, 22, phone_w // 2 + 96, 62], radius=20, fill=(0, 0, 0, 235))
    od.text((42, 30), "09:41", fill=(255, 255, 255, 210), font=f_ui)
    od.text((phone_w - 140, 30), "5G  92%", fill=(255, 255, 255, 210), font=f_sm)

    # Right-column Douyin/XHS action rail (crisp vector icons — zero missing emoji tofu!)
    rx = phone_w - 64
    for idx, (kind, count_lbl) in enumerate([("heart", "4.2k"), ("comment", "186"), ("star", "912"), ("share", "240")]):
        ry = int(phone_h * 0.54) + idx * 124
        od.ellipse([rx - 32, ry - 32, rx + 32, ry + 32], fill=(0, 0, 0, 118), outline=(255, 255, 255, 145), width=2)
        if kind == "heart":
            od.polygon([(rx, ry + 14), (rx - 15, ry - 2), (rx - 8, ry - 13), (rx, ry - 5), (rx + 8, ry - 13), (rx + 15, ry - 2)], fill=(255, 96, 112, 235))
        elif kind == "comment":
            od.rounded_rectangle([rx - 14, ry - 12, rx + 14, ry + 8], radius=6, outline=(255, 255, 255, 235), width=3)
            od.polygon([(rx - 6, ry + 7), (rx - 11, ry + 15), (rx + 2, ry + 7)], fill=(255, 255, 255, 235))
        elif kind == "star":
            pts = []
            for k in range(10):
                ang = -math.pi / 2 + k * math.pi / 5
                rad = 15 if k % 2 == 0 else 6.5
                pts.append((rx + math.cos(ang) * rad, ry + math.sin(ang) * rad))
            od.polygon(pts, fill=(255, 206, 86, 235))
        else:
            od.line([(rx - 12, ry + 8), (rx + 11, ry - 9)], fill=(255, 255, 255, 235), width=3)
            od.polygon([(rx + 14, ry - 11), (rx + 1, ry - 11), (rx + 11, ry + 1)], fill=(255, 255, 255, 235))
        tb = od.textbbox((0, 0), count_lbl, font=f_sm)
        tw = tb[2] - tb[0]
        od.text((rx - tw // 2, ry + 38), count_lbl, fill=(255, 255, 255, 220), font=f_sm)

    # Bottom danger zone (platform caption + progress bar, ~18% bottom height)
    danger_y = int(phone_h * 0.82)
    od.rectangle([0, danger_y, phone_w, phone_h], fill=(0, 0, 0, 115))
    od.line([(0, danger_y), (phone_w, danger_y)], fill=(255, 90, 74, 210), width=3)
    od.text((28, danger_y + 18), "@your_channel · 视频示例", fill=(255, 255, 255, 230), font=f_ui)
    od.text((28, danger_y + 58), "【底部 18% 平台文案遮挡警戒线 — 字幕严禁落入此区】", fill=(255, 168, 120, 225), font=f_sm)
    od.rectangle([28, phone_h - 46, phone_w - 28, phone_h - 40], fill=(255, 255, 255, 75))
    od.rectangle([28, phone_h - 46, int(phone_w * 0.42), phone_h - 40], fill=(255, 255, 255, 235))

    screen = Image.alpha_composite(screen, ov)
    bg.paste(screen, (px0, py0), screen)

    # Right-hand 3-Second Silent Audit Panel
    panel_x = px0 + phone_w + 42
    f_title = load_font(26)
    f_body = load_font(20)
    draw.text((panel_x, py0 + 20), "390px 手机静音 3 秒审片", fill=(240, 168, 60, 255), font=f_title)
    if label:
        draw.text((panel_x, py0 + 66), label, fill=(170, 190, 215, 255), font=f_body)

    checklist = [
        "1. 第一眼焦点唯一？",
        "   还是满屏字卡/标签打架？",
        "",
        "2. 35%+ 呼吸留白还在吗？",
        "   小屏看像电影还是像 PPT？",
        "",
        "3. 材质与光影一眼高级？",
        "   有无简笔画感 / 廉价发光？",
        "",
        "4. 安全区检查：",
        "   主体与字幕避开右侧图标",
        "   与底部 18% 红线遮挡？",
        "",
        "5. 关掉声音看 3 秒：",
        "   观众会不会立刻划走？",
    ]
    cy = py0 + 135
    for line in checklist:
        draw.text((panel_x, cy), line, fill=(230, 234, 240, 255) if line.strip() and line[0].isdigit() else (165, 176, 192, 255), font=f_body)
        cy += 36

    bg.convert("RGB").save(out_png)


def build_motion_preview(motion_frames: list[Path], out_webp: Path, out_grid_jpg: Path, preview_fps: int = 8):
    if not motion_frames:
        return
    # 1. Animated 8fps WebP (640px wide, light & silky)
    sample0 = Image.open(motion_frames[0])
    target_w = 640
    target_h = int(round(target_w * sample0.height / max(sample0.width, 1)))
    if target_h % 2 == 1:
        target_h += 1

    pil_frames = [
        Image.open(p).convert("RGB").resize((target_w, target_h), Image.Resampling.LANCZOS)
        for p in motion_frames
    ]
    dur_ms = int(round(1000 / max(preview_fps, 1)))
    pil_frames[0].save(
        out_webp,
        save_all=True,
        append_images=pil_frames[1:],
        duration=dur_ms,
        loop=0,
        quality=82,
        method=4,
    )

    # 2. 8-frame static progression grid for instant visual inspection of real motion
    pick_n = min(8, len(motion_frames))
    idxs = [int(round(i * (len(motion_frames) - 1) / max(pick_n - 1, 1))) for i in range(pick_n)]
    cols = 4
    rows = math.ceil(pick_n / cols)
    cw = 480
    ch = int(round(cw * sample0.height / max(sample0.width, 1)))
    pad = 16
    hdr = 52
    grid = Image.new("RGB", (cols * cw + (cols + 1) * pad, hdr + rows * ch + (rows + 1) * pad), (15, 18, 24))
    draw = ImageDraw.Draw(grid)
    f_hdr = load_font(20)
    f_tag = load_font(16)
    draw.text((pad, 14), f"MOTION PROGRESSION ({preview_fps}fps PREVIEW · {len(motion_frames)} FRAMES SAMPLED)", fill=(240, 168, 60), font=f_hdr)

    for k, fi_idx in enumerate(idxs):
        r, c = divmod(k, cols)
        x = pad + c * (cw + pad)
        y = hdr + pad + r * (ch + pad)
        im = Image.open(motion_frames[fi_idx]).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
        grid.paste(im, (x, y))
        draw.rectangle([x, y, x + 72, y + 26], fill=(12, 16, 22))
        draw.text((x + 8, y + 4), f"#{fi_idx + 1:02d}", fill=(242, 236, 224), font=f_tag)
    grid.save(out_grid_jpg, quality=90, subsampling=0)


def build_anchored_compare(
    mid_img_path: Path,
    out_jpg: Path,
    lookdev_path: Optional[Path] = None,
    master_ref_path: Optional[Path] = None,
):
    """Places [LOOK-DEV ANCHOR] | [CURRENT SHOT] | [MASTER REF] side-by-side with palette strips."""
    panels: list[tuple[str, Path, tuple[int, int, int]]] = []
    if lookdev_path and lookdev_path.exists():
        panels.append(("ANCHOR 1 · LOOK-DEV HERO FRAME", lookdev_path, (108, 208, 255)))
    panels.append(("CANDIDATE · CURRENT SHOT (MID)", mid_img_path, (240, 168, 60)))
    if master_ref_path and master_ref_path.exists():
        panels.append(("ANCHOR 2 · MASTER BENCHMARK", master_ref_path, (168, 230, 160)))

    target_h = 640
    pad = 24
    hdr_h = 68
    swatch_h = 46
    rendered = []
    for title, path, accent in panels:
        im = Image.open(path).convert("RGB")
        tw = int(round(target_h * im.width / max(im.height, 1)))
        rendered.append((title, im.resize((tw, target_h), Image.Resampling.LANCZOS), accent, extract_dominant_swatches(im, 5)))

    total_w = pad * (len(rendered) + 1) + sum(r[1].width for r in rendered)
    total_h = hdr_h + target_h + swatch_h + pad * 2
    board = Image.new("RGB", (total_w, total_h), (14, 17, 22))
    draw = ImageDraw.Draw(board)
    f_hdr = load_font(22)
    f_lbl = load_font(18)

    draw.text(
        (pad, 18),
        "v3.0 ANCHORED CRITIQUE BOARD  //  STYLE DRIFT & CRAFT CHECK  (60-74 REJECT · 75-84 POLISH · 85-89 PASS · 90+ CINEMA)",
        fill=(242, 236, 224),
        font=f_hdr,
    )

    cx = pad
    for title, im, accent, swatches in rendered:
        board.paste(im, (cx, hdr_h))
        draw.rectangle([cx, hdr_h, cx + im.width - 1, hdr_h + target_h - 1], outline=accent, width=3)
        # Palette swatch strip directly beneath each frame to expose color drift
        sw_w = im.width // max(len(swatches), 1)
        sy = hdr_h + target_h + 6
        for i, rgb in enumerate(swatches):
            draw.rectangle([cx + i * sw_w, sy, cx + (i + 1) * sw_w - 2, sy + 16], fill=rgb)
        draw.text((cx + 4, sy + 22), title, fill=accent, font=f_lbl)
        cx += im.width + pad

    board.save(out_jpg, quality=92, subsampling=0)


CRITIC_RUBRIC_TEMPLATE = """# v3.0 Anchored Blind-Critic Prompt (Anti-Inflation Gate)

请作为独立美术总监（而非工程质检员），同时打开以下图片进行并排严审：
- 定妆/标杆锚点对比图：`{anchored}`
- 始/中/末 2x 高清三联图：`{triplet}`
- 390px 手机屏静音 3 秒视图：`{mobile}`
- 8fps 动作演进格：`{motion_grid}`（动态预览：`{motion_webp}`）

## 硬评分锚点（严禁 98 分工程自嗨！）
- **60–74 分（直接退回重做）**：无穿帮、字清楚，但看起来像高级 PPT / 矢量简笔画 / 画风与定妆帧脱节 / 画面信息过载。
- **75–84 分（必须继续精雕）**：构图合格、动效顺畅，但光影扁平、缺少材质厚重感或局部出现廉价发光/现代圆角 UI 违和感。
- **85–89 分（合格锁镜门槛）**：单帧可直接当封面，材质与定妆帧高度一致，主体有真实受光/背光/轮廓逆光，物理动作自然。
- **90+ 分（电影级精雕放行）**：具有海报级构图呼吸感（>=35% 负空间）、惊艳光影氛围与强艺术辨识度。

## 客观遥测摘要
- 中帧呼吸留白估算：`{breathing_pct}%`（>=35% 目标：`{breathing_ok}`）
- 运动平均 MAD：`{mean_mad}` | 最长静帧：`{dead_s}s`（死帧警告：`{dead_warn}`）
- 亮度区间：`P05={p05} / Mean={mean_luma} / P95={p95}` | 死黑 `{crush}%` | 高光过曝 `{clip}%`
"""


def main():
    ap = argparse.ArgumentParser(description="Antigravity Studio v3.0 Dynamic Craft QC & Anchored Review Pack")
    src_group = ap.add_mutually_exclusive_group(required=True)
    src_group.add_argument("--html", type=str, help="Path to HTML scene exposing window.renderFrame(fi)")
    src_group.add_argument("--mp4", type=str, help="Path to rendered MP4 file")
    ap.add_argument("--start", type=float, default=0.0, help="Shot start time in seconds (default 0.0)")
    ap.add_argument("--end", type=float, default=None, help="Shot end time in seconds (default 6.0 for HTML, full dur for MP4)")
    ap.add_argument("--w", type=int, default=1920, help="HTML viewport width (default 1920)")
    ap.add_argument("--h", type=int, default=1080, help="HTML viewport height (default 1080)")
    ap.add_argument("--fps", type=float, default=60.0, help="HTML scene FPS (default 60)")
    ap.add_argument("--preview-fps", type=int, default=8, help="Lightweight motion preview FPS (default 8)")
    ap.add_argument("--max-motion-frames", type=int, default=24, help="Max motion preview frames (default 24 -> 3s @ 8fps)")
    ap.add_argument("--lookdev", type=str, default=None, help="Optional Look-Dev Hero Frame anchor PNG/JPG")
    ap.add_argument("--master-ref", type=str, default=None, help="Optional Master Benchmark reference PNG/JPG")
    ap.add_argument("--query", type=str, default="", help="Optional URL query string appended to --html (e.g. 'view=assets')")
    ap.add_argument("--label", type=str, default="", help="Optional shot label shown on QC boards")
    ap.add_argument("--out", type=str, required=True, help="Output directory for QC pack")
    args = ap.parse_args()

    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    motion_dir = out_dir / "_motion_tmp"
    motion_dir.mkdir(parents=True, exist_ok=True)

    t_start = max(0.0, args.start)
    if args.mp4:
        mp4_path = Path(args.mp4).resolve()
        w, h, fps, dur = probe_mp4(mp4_path)
        t_end = min(dur, args.end) if args.end is not None else dur
    else:
        w, h, fps = args.w, args.h, args.fps
        t_end = args.end if args.end is not None else (t_start + 6.0)

    span = max(0.1, t_end - t_start)
    t_s = t_start + span * 0.08
    t_m = t_start + span * 0.50
    t_e = t_start + span * 0.92

    # Build 8fps motion sampling timeline (capped to max_motion_frames across the shot)
    n_motion = max(6, min(args.max_motion_frames, int(round(span * args.preview_fps))))
    motion_times = [t_start + (i / max(n_motion - 1, 1)) * span for i in range(n_motion)]

    t0 = time.perf_counter()
    capture_meta = {}
    if args.html:
        html_path = Path(args.html).resolve()
        pairs = [
            (int(round(t_s * fps)), "qc_2x_start.png"),
            (int(round(t_m * fps)), "qc_2x_mid.png"),
            (int(round(t_e * fps)), "qc_2x_end.png"),
        ]
        for idx, mt in enumerate(motion_times):
            pairs.append((int(round(mt * fps)), f"_m_{idx:03d}.png"))

        capture_meta = capture_html_frames(html_path, pairs, out_dir, w, h, fps, query=args.query)
        motion_paths = []
        for idx in range(len(motion_times)):
            src_p = out_dir / f"_m_{idx:03d}.png"
            dst_p = motion_dir / f"m_{idx:03d}.png"
            shutil.move(str(src_p), str(dst_p))
            motion_paths.append(dst_p)
    else:
        mp4_path = Path(args.mp4).resolve()
        max_seek = max(0.0, dur - 1.5 / max(fps, 1.0))
        capture_mp4_frames(
            mp4_path,
            [(t_s, "qc_2x_start.png"), (t_m, "qc_2x_mid.png"), (t_e, "qc_2x_end.png")],
            out_dir,
            max_seek_s=max_seek,
        )
        motion_pairs = [(mt, f"m_{idx:03d}.png") for idx, mt in enumerate(motion_times)]
        capture_mp4_frames(mp4_path, motion_pairs, motion_dir, max_seek_s=max_seek)
        motion_paths = [motion_dir / name for _, name in motion_pairs]

    p_start = out_dir / "qc_2x_start.png"
    p_mid = out_dir / "qc_2x_mid.png"
    p_end = out_dir / "qc_2x_end.png"

    m_start = analyze_frame_metrics(p_start)
    m_mid = analyze_frame_metrics(p_mid)
    m_end = analyze_frame_metrics(p_end)
    eff_motion_fps = (len(motion_times) - 1) / span if span > 0 else args.preview_fps
    m_motion = compute_motion_mad(motion_paths, eff_motion_fps)

    triplet_jpg = out_dir / "qc_triplet_strip.jpg"
    mobile_png = out_dir / "qc_mobile_390px.png"
    motion_webp = out_dir / "qc_motion_8fps.webp"
    motion_grid = out_dir / "qc_motion_strip_8fps.jpg"
    anchored_jpg = out_dir / "qc_anchored_compare.jpg"

    build_triplet_strip(
        [
            (f"START  t={t_s:.2f}s  (f{int(round(t_s * fps))})", p_start),
            (f"MID    t={t_m:.2f}s  (f{int(round(t_m * fps))})", p_mid),
            (f"END    t={t_e:.2f}s  (f{int(round(t_e * fps))})", p_end),
        ],
        triplet_jpg,
        m_mid,
    )
    build_mobile_390px_mockup(p_mid, mobile_png, label=args.label or (Path(args.html).name if args.html else Path(args.mp4).name))
    build_motion_preview(motion_paths, motion_webp, motion_grid, preview_fps=args.preview_fps)
    build_anchored_compare(
        p_mid,
        anchored_jpg,
        lookdev_path=Path(args.lookdev).resolve() if args.lookdev else None,
        master_ref_path=Path(args.master_ref).resolve() if args.master_ref else None,
    )

    # Clean temporary individual motion PNGs to keep directory spotless
    _safe_rmtree(motion_dir)

    metrics = {
        "source": str(args.html or args.mp4),
        "range_s": [round(t_start, 3), round(t_end, 3)],
        "elapsed_s": round(time.perf_counter() - t0, 2),
        "capture": capture_meta,
        "frames": {"start": m_start, "mid": m_mid, "end": m_end},
        "motion": m_motion,
        "artifacts": {
            "start_png": str(p_start),
            "mid_png": str(p_mid),
            "end_png": str(p_end),
            "triplet_jpg": str(triplet_jpg),
            "mobile_390px_png": str(mobile_png),
            "motion_webp": str(motion_webp),
            "motion_grid_jpg": str(motion_grid),
            "anchored_compare_jpg": str(anchored_jpg),
        },
    }
    (out_dir / "qc_metrics.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8")

    rubric = CRITIC_RUBRIC_TEMPLATE.format(
        anchored=anchored_jpg,
        triplet=triplet_jpg,
        mobile=mobile_png,
        motion_grid=motion_grid,
        motion_webp=motion_webp,
        breathing_pct=m_mid["breathing_space_pct"],
        breathing_ok="PASS" if m_mid["breathing_pass_ge_35pct"] else "FAIL",
        mean_mad=m_motion["mean_mad"],
        dead_s=m_motion["max_dead_hold_s"],
        dead_warn=m_motion["dead_hold_warning"],
        p05=m_mid["p05_luma"],
        mean_luma=m_mid["mean_luma"],
        p95=m_mid["p95_luma"],
        crush=m_mid["pct_black_crush"],
        clip=m_mid["pct_white_clip"],
    )
    (out_dir / "anchored_critic_prompt.md").write_text(rubric, encoding="utf-8")

    print(
        f"[QC PACK READY] {out_dir} in {metrics['elapsed_s']}s | "
        f"Breathing={m_mid['breathing_space_pct']}% | MotionMAD={m_motion['mean_mad']} | "
        f"DeadHold={m_motion['max_dead_hold_s']}s | WebGL2={capture_meta.get('isWebGL', 'N/A')}"
    )


if __name__ == "__main__":
    main()
