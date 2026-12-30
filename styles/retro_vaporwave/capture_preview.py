"""Fast RTX GPU WebGL2 still capture for Style #09 (16:9 + 9:16 preview PNGs)."""
from __future__ import annotations

import http.server
import json
import secrets
import shutil
import subprocess
import sys as _sys
import threading
import time
import urllib.parse
from pathlib import Path

STYLE_DIR = Path(__file__).resolve().parent
_STUDIO_ROOT = STYLE_DIR.parents[1]
if str(_STUDIO_ROOT) not in _sys.path:
    _sys.path.insert(0, str(_STUDIO_ROOT))
from core.env_paths import STUDIO_ROOT as WORKSPACE_ROOT  # noqa: E402
from core.env_paths import find_chrome  # noqa: E402

CHROME_EXE = Path(find_chrome() or "chrome")

HARNESS = r"""<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>*{margin:0;padding:0}html,body{background:#000;overflow:hidden}iframe{border:0;display:block}</style></head>
<body><iframe id="f"></iframe><script>
(async () => {
  const qs = new URLSearchParams(location.search);
  const token = qs.get("token"), target = qs.get("target"), outName = qs.get("out");
  const W = parseInt(qs.get("w"), 10), H = parseInt(qs.get("h"), 10), fi = parseInt(qs.get("fi") || "150", 10);
  const fr = document.getElementById("f");
  fr.style.width = W + "px"; fr.style.height = H + "px";
  const loaded = new Promise((res, rej) => { fr.onload = res; fr.onerror = rej; });
  fr.src = target;
  await loaded;
  const cw = fr.contentWindow;
  for (let i = 0; i < 200 && typeof cw.renderFrame !== "function"; i++) await new Promise(r => setTimeout(r, 25));
  if (typeof cw.qcReady === "function") await cw.qcReady();
  cw.renderFrame(fi);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const cv = cw.STUDIO_OUTPUT_CANVAS || fr.contentDocument.querySelector("canvas[data-output='true']") || fr.contentDocument.querySelector("canvas");
  const blob = await new Promise(res => cv.toBlob(res, "image/png"));
  await fetch(`/__upload?name=${encodeURIComponent(outName)}&token=${encodeURIComponent(token)}&webgl2=${cw.STUDIO_POST_WEBGL2 ? 1 : 0}`, {
    method: "POST", headers: { "Content-Type": "image/png" }, body: blob
  });
})().catch(async e => {
  const qs = new URLSearchParams(location.search);
  await fetch(`/__err?token=${encodeURIComponent(qs.get("token"))}`, { method: "POST", body: String(e && e.stack || e) });
});
</script></body></html>"""


def capture_one(w: int, h: int, fi: int, out_name: str, preset: str = "sunset_neon") -> dict:
    token = secrets.token_hex(8)
    done = threading.Event()
    result: dict = {}

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=str(WORKSPACE_ROOT), **kw)
        def log_message(self, *a): pass
        def do_GET(self):
            p = urllib.parse.urlparse(self.path)
            if p.path == "/__harness":
                b = HARNESS.encode("utf-8")
                self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b); return
            super().do_GET()
        def do_POST(self):
            p = urllib.parse.urlparse(self.path)
            qs = urllib.parse.parse_qs(p.query)
            if (qs.get("token") or [""])[0] != token:
                self.send_response(403); self.end_headers(); return
            ln = int(self.headers.get("Content-Length", "0"))
            body = self.rfile.read(ln) if ln > 0 else b""
            if p.path == "/__upload":
                out_path = STYLE_DIR / qs["name"][0]
                out_path.write_bytes(body)
                result["path"] = str(out_path)
                result["bytes"] = len(body)
                result["webgl2"] = (qs.get("webgl2") or ["0"])[0] == "1"
                done.set()
            elif p.path == "/__err":
                result["error"] = body.decode("utf-8", errors="replace")
                done.set()
            self.send_response(200); self.send_header("Content-Length", "2"); self.end_headers(); self.wfile.write(b"OK")

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    prof = STYLE_DIR / f"_tmp_prof_{token}"
    prof.mkdir(parents=True, exist_ok=True)
    target = f"/styles/retro_vaporwave/retro_vaporwave.html?w={w}&h={h}&f={fi}&preset={preset}"
    url = f"http://127.0.0.1:{port}/__harness?token={token}&w={w}&h={h}&fi={fi}&out={urllib.parse.quote(out_name)}&target={urllib.parse.quote(target)}"
    proc = subprocess.Popen([
        str(CHROME_EXE), "--headless=new", "--enable-gpu", "--use-gl=angle", "--use-angle=d3d11",
        "--ignore-gpu-blocklist", "--enable-accelerated-2d-canvas", "--no-first-run",
        "--disable-extensions", f"--window-size={w},{h}", f"--user-data-dir={prof}", url,
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        if not done.wait(timeout=30.0):
            raise TimeoutError(f"Timeout capturing {out_name}")
        if "error" in result:
            raise RuntimeError(result["error"])
        return result
    finally:
        proc.terminate()
        try: proc.wait(timeout=3)
        except subprocess.TimeoutExpired: proc.kill()
        srv.shutdown(); srv.server_close()
        shutil.rmtree(prof, ignore_errors=True)


if __name__ == "__main__":
    t0 = time.perf_counter()
    r16 = capture_one(1920, 1080, 150, "preview_16x9.png", "sunset_neon")
    r9 = capture_one(1080, 1920, 150, "preview_9x16.png", "sunset_neon")
    print(f"[OK] {time.perf_counter() - t0:.2f}s | 16:9={r16} | 9:16={r9}")
