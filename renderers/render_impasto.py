r"""
Unified 5-Shard RTX 5070 GPU WebCodecs Renderer for Painterly Impasto + Veo 3.1 Cinema (`render_impasto.py`)
============================================================================================================
Usage:
  python renderers/render_impasto.py --project my_project --qc-sheets
  python renderers/render_impasto.py --project my_project --full --cover
"""
from __future__ import annotations

import argparse
import http.server
import json
import os
import secrets
import shutil
import subprocess
import sys as _sys
import threading
import time
import urllib.parse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

_STUDIO_ROOT = Path(__file__).resolve().parents[1]
if str(_STUDIO_ROOT) not in _sys.path:
    _sys.path.insert(0, str(_STUDIO_ROOT))
from core.env_paths import WORKSPACE_ROOT, find_chrome, find_ffmpeg, find_ffprobe, find_font  # noqa: E402

OFL_FONT_BOLD = find_font("ofl_ass/NotoSansSC-Bold.otf")
CHROME_EXE = Path(find_chrome() or "chrome")
FFMPEG = find_ffmpeg()
FFPROBE = find_ffprobe()
W, H, FPS = 1920, 1080, 60


class RenderState:
    def __init__(self, token: str, shard_files: dict[int, Path], png_dir: Path | None):
        self.token = token
        self.shard_files = shard_files
        self.png_dir = png_dir
        self.lock = threading.Lock()
        self.done_shards: dict[int, dict] = {}
        self.stills_result: dict | None = None
        self.errors: list[dict] = []
        self.event = threading.Event()


class StageServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    request_queue_size = 512
    def __init__(self, addr, handler_cls, state: RenderState):
        super().__init__(addr, handler_cls)
        self.render_state = state


class StageHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WORKSPACE_ROOT), **kwargs)
    def log_message(self, format, *args): pass
    def _check_token(self, qs): return (qs.get("token") or [""])[0] == self.server.render_state.token

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)
        st: RenderState = self.server.render_state
        if not self._check_token(qs): self.send_response(403); self.end_headers(); return
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else b""

        if parsed.path == "/__upload_h264":
            sid = int(qs["shard"][0])
            with open(st.shard_files[sid], "ab" if qs.get("append", ["0"])[0] == "1" else "wb") as f: f.write(body)
            self.send_response(200); self.send_header("Content-Length", "2"); self.end_headers(); self.wfile.write(b"OK"); return
        if parsed.path == "/__shard_done":
            payload = json.loads(body.decode("utf-8"))
            with st.lock: st.done_shards[int(payload["shard"])] = payload; st.event.set()
            self.send_response(200); self.send_header("Content-Length", "2"); self.end_headers(); self.wfile.write(b"OK"); return
        if parsed.path == "/__upload_png":
            (st.png_dir / os.path.basename(qs["name"][0])).write_bytes(body)
            self.send_response(200); self.send_header("Content-Length", "2"); self.end_headers(); self.wfile.write(b"OK"); return
        if parsed.path == "/__stills_done":
            with st.lock: st.stills_result = json.loads(body.decode("utf-8")); st.event.set()
            self.send_response(200); self.send_header("Content-Length", "2"); self.end_headers(); self.wfile.write(b"OK"); return
        if parsed.path == "/__worker_error":
            with st.lock: st.errors.append(json.loads(body.decode("utf-8")) if body else {"message": "unknown"}); st.event.set()
            self.send_response(200); self.send_header("Content-Length", "2"); self.end_headers(); self.wfile.write(b"OK"); return
        self.send_response(404); self.end_headers()


def _launch_chrome(url: str, profile_dir: Path) -> subprocess.Popen:
    profile_dir.mkdir(parents=True, exist_ok=True)
    return subprocess.Popen([
        str(CHROME_EXE), "--headless=new", "--enable-gpu", "--use-gl=angle", "--use-angle=d3d11",
        "--ignore-gpu-blocklist", "--enable-accelerated-2d-canvas", "--enable-accelerated-video-encode",
        "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
        "--disable-backgrounding-occluded-windows", "--autoplay-policy=no-user-gesture-required",
        "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync",
        "--window-size=1920,1080", f"--user-data-dir={profile_dir}", url,
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def _terminate_procs(procs):
    for p in procs:
        if p.poll() is None:
            try: p.terminate()
            except OSError: pass
    deadline = time.perf_counter() + 3.0
    for p in procs:
        try: p.wait(timeout=max(0.05, deadline - time.perf_counter()))
        except subprocess.TimeoutExpired:
            try: p.kill()
            except OSError: pass


def _safe_rmtree(path: Path):
    if not path.exists(): return
    for _ in range(5):
        try: shutil.rmtree(path, ignore_errors=False); return
        except OSError: time.sleep(0.25)
    shutil.rmtree(path, ignore_errors=True)


def render_stills(project: str, frame_list, out_dir: Path, tmp_root: Path, timeout_s: float = 90.0) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    token = secrets.token_hex(12)
    run_tmp = tmp_root / f"stills_{token[:8]}"
    state = RenderState(token=token, shard_files={}, png_dir=out_dir)
    server = StageServer(("127.0.0.1", 0), StageHandler, state)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = (
        f"http://127.0.0.1:{port}/projects/{project}/src/stage.html"
        f"?mode=stills&frames={urllib.parse.quote(','.join(str(f) for f, _ in frame_list))}"
        f"&names={urllib.parse.quote(','.join(n for _, n in frame_list))}&token={token}"
    )
    procs = []; t0 = time.perf_counter()
    try:
        procs.append(_launch_chrome(url, run_tmp / "chrome_stills"))
        deadline = time.perf_counter() + timeout_s
        while time.perf_counter() < deadline:
            state.event.wait(timeout=0.25); state.event.clear()
            with state.lock:
                if state.errors: raise RuntimeError(f"Browser stills error: {state.errors[0]}")
                if state.stills_result is not None:
                    res = state.stills_result; res["wall_s"] = round(time.perf_counter() - t0, 2); return res
        raise TimeoutError(f"Timed out after {timeout_s}s")
    finally:
        _terminate_procs(procs); server.shutdown(); server.server_close(); _safe_rmtree(run_tmp)


def build_qc_grid(shots_dir: Path, out_jpg: Path, beats: dict, hero_times: list[float], title: str):
    cols, rows = 4, 4
    cell_w, cell_h, hdr_h = 960, 540, 76
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h + hdr_h), (8, 10, 16))
    draw = ImageDraw.Draw(sheet)
    font_hdr = ImageFont.truetype(str(OFL_FONT_BOLD), 32)
    font_lbl = ImageFont.truetype(str(OFL_FONT_BOLD), 22)
    draw.rectangle([0, 0, sheet.width, hdr_h], fill=(15, 19, 30))
    draw.text((32, 20), title, fill=(248, 244, 236), font=font_hdr)
    for idx, sh in enumerate(beats["shots"]):
        r, c = divmod(idx, cols)
        x0, y0 = c * cell_w, hdr_h + r * cell_h
        with Image.open(shots_dir / f"shot_{idx + 1:02d}.png") as im:
            sheet.paste(im.convert("RGB").resize((cell_w, cell_h), Image.Resampling.LANCZOS), (x0, y0))
        lbl = f"{sh['code']} {sh['name']} @{hero_times[idx]:05.2f}s [{sh['t0']:.1f}-{sh['t1']:.1f}s]"
        tw = int(draw.textlength(lbl, font=font_lbl)) + 24
        draw.rectangle([x0 + cell_w - tw - 12, y0 + 10, x0 + cell_w - 12, y0 + 44], fill=(8, 10, 18))
        draw.text((x0 + cell_w - tw, y0 + 14), lbl, fill=(255, 212, 107), font=font_lbl)
        draw.rectangle([x0, y0, x0 + cell_w - 1, y0 + cell_h - 1], outline=(42, 54, 74), width=2)
    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_jpg, format="JPEG", quality=93, subsampling=0)


def probe_video(mp4_path: Path) -> dict:
    raw = subprocess.check_output([
        FFPROBE, "-v", "error",
        "-show_entries", "stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,nb_frames,duration,color_space,color_range",
        "-show_entries", "format=duration,size", "-of", "json", str(mp4_path),
    ], text=True)
    data = json.loads(raw)
    v = next((s for s in data["streams"] if s["codec_type"] == "video"), {})
    a = next((s for s in data["streams"] if s["codec_type"] == "audio"), {})
    vd, ad = float(v.get("duration") or data["format"]["duration"]), float(a.get("duration") or 0)
    return {
        "nb_frames": int(v.get("nb_frames") or 0), "pix_fmt": v.get("pix_fmt"),
        "color_space": v.get("color_space"), "color_range": v.get("color_range"),
        "v_dur": round(vd, 6), "a_dur": round(ad, 6), "av_diff": round(abs(vd - ad), 6),
        "size_mb": round(int(data["format"]["size"]) / (1024 * 1024), 2),
    }


def render_sharded(project: str, master_wav: Path, out_mp4: Path, tmp_root: Path, total_frames: int, num_shards: int = 5, bitrate: int = 46_000_000):
    exact_dur = total_frames / FPS
    token = secrets.token_hex(12)
    run_tmp = tmp_root / f"enc_{token[:8]}"
    run_tmp.mkdir(parents=True, exist_ok=True); out_mp4.parent.mkdir(parents=True, exist_ok=True)

    shard_specs, shard_files = [], {}
    base, rem = divmod(total_frames, num_shards)
    cur = 0
    for i in range(num_shards):
        nxt = cur + base + (1 if i < rem else 0)
        p = run_tmp / f"shard_{i:02d}.h264"; shard_files[i] = p
        shard_specs.append((i, cur, nxt, p)); cur = nxt

    state = RenderState(token=token, shard_files=shard_files, png_dir=None)
    server = StageServer(("127.0.0.1", 0), StageHandler, state)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    procs = []; t_all0 = time.perf_counter()
    try:
        t_gpu0 = time.perf_counter()
        for sid, s0, s1, _ in shard_specs:
            url = f"http://127.0.0.1:{port}/projects/{project}/src/stage.html?mode=encode&shard={sid}&start={s0}&end={s1}&bitrate={bitrate}&token={token}"
            procs.append(_launch_chrome(url, run_tmp / f"chrome_s{sid:02d}"))
        deadline = time.perf_counter() + 360.0
        while time.perf_counter() < deadline:
            state.event.wait(timeout=0.25); state.event.clear()
            with state.lock:
                if state.errors: raise RuntimeError(f"Shard error: {state.errors[0]}")
                if len(state.done_shards) == num_shards: break
        else:
            raise TimeoutError("Timed out waiting for shards")
        gpu_dt = time.perf_counter() - t_gpu0
        _terminate_procs(procs); procs.clear()

        merged = run_tmp / "merged.h264"
        with open(merged, "wb") as mf:
            for _, _, _, sp in shard_specs: mf.write(sp.read_bytes())

        t_mux0 = time.perf_counter()
        subprocess.check_call([
            FFMPEG, "-y", "-loglevel", "error",
            "-fflags", "+genpts", "-r", str(FPS), "-f", "h264", "-i", str(merged),
            "-i", str(master_wav), "-map", "0:v:0", "-map", "1:a:0",
            "-vf", "scale=1920:1080:in_color_matrix=bt709:out_color_matrix=bt709:out_range=tv,format=yuv420p",
            "-frames:v", str(total_frames), "-r", str(FPS), "-fps_mode", "cfr",
            "-c:v", "libx264", "-threads", "24", "-preset", "fast", "-crf", "16",
            "-profile:v", "high", "-level:v", "4.2", "-pix_fmt", "yuv420p",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
            "-g", "60", "-af", f"atrim=start=0:duration={exact_dur:.6f},asetpts=PTS-STARTPTS",
            "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2",
            "-t", f"{exact_dur:.6f}", "-movflags", "+faststart", str(out_mp4),
        ])
        mux_dt = time.perf_counter() - t_mux0
        dec = subprocess.run([FFMPEG, "-v", "error", "-i", str(out_mp4), "-f", "null", "-"], capture_output=True, text=True)
        if dec.returncode != 0 or dec.stderr.strip(): raise RuntimeError(f"Decode err: {dec.stderr}")
        meta = probe_video(out_mp4)
        print(
            f"[IMPASTO RENDER OK] {out_mp4.name} | {meta['nb_frames']}f ({meta['v_dur']:.4f}s) | "
            f"GPU({num_shards}x): {gpu_dt:.2f}s ({total_frames / max(0.01, gpu_dt):.1f} FPS) | x264+Mux: {mux_dt:.2f}s | "
            f"Total: {time.perf_counter() - t_all0:.2f}s | {meta['size_mb']:.2f} MB | "
            f"{meta['pix_fmt']} {meta['color_space']}/{meta['color_range']} | av_diff={meta['av_diff']:.4f}s | decode_err=0",
            flush=True,
        )
    finally:
        _terminate_procs(procs); server.shutdown(); server.server_close(); _safe_rmtree(run_tmp)
        try:
            if tmp_root.exists() and not any(tmp_root.iterdir()): tmp_root.rmdir()
        except OSError: pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", required=True)
    ap.add_argument("--qc-sheets", action="store_true")
    ap.add_argument("--full", action="store_true")
    ap.add_argument("--shards", type=int, default=5)
    args = ap.parse_args()

    proj_dir = WORKSPACE_ROOT / "projects" / args.project
    tmp_root = proj_dir / "_tmp_shards"
    beats_path = next((proj_dir / "audio").glob("beats_*.json"))
    master_wav = next((proj_dir / "audio").glob("master_*.wav"))
    beats = json.loads(beats_path.read_text(encoding="utf-8"))
    total_f = int(beats["total_frames"])

    # Pick crisp 60% dramatic peak inside each shot for 4x4 storyboard QC
    hero_times = [round(sh["t0"] + (sh["t1"] - sh["t0"]) * 0.58, 2) for sh in beats["shots"]]
    try:
        if args.qc_sheets:
            flist = [(max(0, min(total_f - 1, int(round(ts * FPS)))), f"shot_{i + 1:02d}.png") for i, ts in enumerate(hero_times)]
            res = render_stills(args.project, flist, proj_dir / "qc" / "shots14", tmp_root)
            title = f"{beats['title']}  |  B版·表现主义厚涂 + Veo 3.1 实拍电影版 ({beats['bpm']:.0f} BPM · 60.00s)"
            build_qc_grid(proj_dir / "qc" / "shots14", proj_dir / "qc" / f"qc_{args.project}_4x4.jpg", beats, hero_times, title)
            print(f"[QC SHEETS OK] {args.project} 14 PNGs + 4x4 grid (WebGL2={res.get('webgl2')}) in {res['wall_s']}s", flush=True)
        if args.full:
            render_sharded(args.project, master_wav, proj_dir / "out" / f"{args.project}_60fps.mp4", tmp_root, total_f, num_shards=args.shards)
    finally:
        _safe_rmtree(tmp_root)


if __name__ == "__main__":
    main()
