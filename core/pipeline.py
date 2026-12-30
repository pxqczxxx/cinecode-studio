"""
Antigravity Studio Universal 60fps Render & Composite Pipeline
Usage:
  python core/pipeline.py projects/<slug>/manifest.json [seg_id1 seg_id2 ...]
"""
import http.server
import json
import os
import subprocess
import sys
import threading
from pathlib import Path as _Path

from playwright.sync_api import sync_playwright

_STUDIO_ROOT = _Path(__file__).resolve().parents[1]
if str(_STUDIO_ROOT) not in sys.path:
    sys.path.insert(0, str(_STUDIO_ROOT))
from core.env_paths import STUDIO_ROOT as _SR  # noqa: E402
from core.env_paths import find_chrome as _find_chrome  # noqa: E402
from core.env_paths import find_ffmpeg as _find_ffmpeg  # noqa: E402
from core.env_paths import find_ffprobe as _find_ffprobe  # noqa: E402

STUDIO_ROOT = str(_SR)
CHROME_EXE = _find_chrome() or "chrome"
FFMPEG_BIN = _find_ffmpeg()
FFPROBE_BIN = _find_ffprobe()


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, serve_dir=STUDIO_ROOT, **kwargs):
        super().__init__(*args, directory=serve_dir, **kwargs)
    def log_message(self, format, *args):
        pass


def get_duration(path):
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", path
    ]).decode().strip()
    return float(out)


def render_segment(page, port, proj_dir, renders_dir, seg, w, h, fps):
    seg_id = seg["id"]
    dur = float(seg["duration"])
    n_frames = int(round(dur * fps))
    out_mp4 = os.path.join(renders_dir, f"{seg_id}.mp4")
    check_times = seg.get("qc_times", [round(dur * 0.35, 2), round(dur * 0.75, 2)])

    rel_html = os.path.relpath(os.path.join(proj_dir, seg["html"]), STUDIO_ROOT).replace("\\", "/")
    url = f"http://127.0.0.1:{port}/{rel_html}"
    page.goto(url, wait_until="load")
    page.wait_for_function("typeof window.renderFrame === 'function'")

    mode = seg.get("mode", "opaque")
    if mode == "composite":
        bg_mp4 = seg["bg_video"]
        if not os.path.isabs(bg_mp4):
            bg_mp4 = os.path.normpath(os.path.join(proj_dir, bg_mp4))
        src_dur = get_duration(bg_mp4)
        pts_factor = dur / src_dur
        bg_filter = seg.get("bg_filter", "")
        fc = (
            f"[0:v]setpts={pts_factor:.6f}*PTS,fps={fps},scale={w}:{h}:force_original_aspect_ratio=increase,"
            f"crop={w}:{h}{bg_filter},format=rgba[bg];"
            f"[1:v]format=rgba[ov];"
            f"[bg][ov]overlay=0:0:shortest=1,format=yuv420p[v]"
        )
        cmd = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", bg_mp4,
            "-f", "image2pipe", "-vcodec", "png", "-framerate", str(fps), "-i", "-",
            "-filter_complex", fc, "-map", "[v]", "-t", f"{dur:.3f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-pix_fmt", "yuv420p",
            out_mp4,
        ]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for fi in range(n_frames):
            page.evaluate("fi => window.renderFrame(fi)", fi)
            proc.stdin.write(page.screenshot(type="png", omit_background=True))
    else:
        cmd = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
            "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-pix_fmt", "yuv420p",
            out_mp4,
        ]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for fi in range(n_frames):
            page.evaluate("fi => window.renderFrame(fi)", fi)
            proc.stdin.write(page.screenshot(type="jpeg", quality=93))

    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"FFmpeg failed on {seg_id}: rc={rc}")

    for idx, ct in enumerate(check_times):
        chk_path = os.path.join(renders_dir, f"{seg_id}_qc{idx+1}.jpg")
        subprocess.check_call([
            "ffmpeg", "-y", "-loglevel", "error", "-ss", f"{ct:.2f}",
            "-i", out_mp4, "-frames:v", "1", "-q:v", "2", chk_path
        ])
    print(f"[OK {mode.upper()}] {seg_id}: {n_frames}f ({dur:.2f}s @ {fps}fps) -> {os.path.getsize(out_mp4)/1048576:.2f} MB", flush=True)


def assemble(proj_dir, renders_dir, manifest):
    concat_txt = os.path.join(renders_dir, "concat.txt")
    with open(concat_txt, "w", encoding="ascii") as f:
        for seg in manifest["segments"]:
            p = os.path.join(renders_dir, f"{seg['id']}.mp4")
            f.write(f"file '{p}'\n")

    out_mp4 = os.path.join(proj_dir, manifest["output"])
    audio = manifest.get("audio")
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", concat_txt]
    if audio:
        audio_path = audio if os.path.isabs(audio) else os.path.normpath(os.path.join(proj_dir, audio))
        cmd += ["-i", audio_path, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest"]
    else:
        cmd += ["-c:v", "copy"]
    cmd += ["-movflags", "+faststart", out_mp4]
    subprocess.check_call(cmd)
    print(f"[ASSEMBLED] {out_mp4} ({os.path.getsize(out_mp4)/1048576:.2f} MB)", flush=True)


def main():
    if len(sys.argv) < 2:
        print("Usage: pipeline.py <manifest.json> [seg_id ...]")
        sys.exit(1)
    manifest_path = os.path.abspath(sys.argv[1])
    proj_dir = os.path.dirname(manifest_path)
    only = set(sys.argv[2:]) if len(sys.argv) > 2 else None

    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    w = int(manifest.get("width", 1080))
    h = int(manifest.get("height", 1920))
    fps = int(manifest.get("fps", 60))
    renders_dir = os.path.join(proj_dir, manifest.get("renders_dir", "renders"))
    os.makedirs(renders_dir, exist_ok=True)

    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME_EXE,
            headless=True,
            args=["--use-gl=angle", "--use-angle=d3d11", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox"],
        )
        page = browser.new_page(viewport={"width": w, "height": h})
        page.on("pageerror", lambda err: print("PAGEERROR:", err, flush=True))

        for seg in manifest["segments"]:
            if only and seg["id"] not in only:
                continue
            render_segment(page, port, proj_dir, renders_dir, seg, w, h, fps)
        browser.close()
    httpd.shutdown()

    if not only or manifest.get("always_assemble", True):
        if all(os.path.exists(os.path.join(renders_dir, f"{s['id']}.mp4")) for s in manifest["segments"]):
            assemble(proj_dir, renders_dir, manifest)


if __name__ == "__main__":
    main()
