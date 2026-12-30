"""CineCode Studio environment health check (`python scripts/doctor.py`)."""
from __future__ import annotations

import importlib.util
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from core.env_paths import FONTS_DIR, find_blender, find_chrome, find_ffmpeg, find_ffprobe  # noqa: E402


def _check_mod(name: str, required: bool) -> bool:
    ok = importlib.util.find_spec(name) is not None
    tag = "OK" if ok else ("MISSING" if required else "OPTIONAL")
    print(f"[{tag:8}] Python package: {name}")
    return ok or not required


def _check_cmd(label: str, path_or_name: str | None, required: bool) -> bool:
    found = None
    if path_or_name:
        if Path(path_or_name).exists():
            found = path_or_name
        else:
            found = shutil.which(path_or_name)
    tag = "OK" if found else ("MISSING" if required else "OPTIONAL")
    detail = found or "not found"
    print(f"[{tag:8}] {label}: {detail}")
    return bool(found) or not required


def main() -> int:
    print(f"CineCode Studio Doctor (root: {ROOT})")
    print("-" * 64)
    ok = True
    py_ok = sys.version_info >= (3, 11)
    print(f"[{'OK' if py_ok else 'MISSING':8}] Python >= 3.11: {sys.version.split()[0]}")
    ok &= py_ok

    ok &= _check_mod("PIL", required=True)
    ok &= _check_mod("numpy", required=True)
    _check_mod("playwright", required=False)

    ok &= _check_cmd("FFmpeg", find_ffmpeg(), required=True)
    ok &= _check_cmd("FFprobe", find_ffprobe(), required=True)
    ok &= _check_cmd("Chrome/Chromium/Edge", find_chrome(), required=True)
    _check_cmd("Node.js (engine/*.mjs)", "node", required=False)
    _check_cmd("Blender 4.5+ (3D-to-2D)", find_blender(), required=False)

    fonts = [
        FONTS_DIR / "NotoSerifSC-VF.ttf",
        FONTS_DIR / "LXGWWenKai-Regular.ttf",
        FONTS_DIR / "ofl_ass" / "NotoSansSC-Bold.otf",
    ]
    found_fonts = sum(1 for f in fonts if f.exists())
    tag = "OK" if found_fonts == len(fonts) else "OPTIONAL"
    print(f"[{tag:8}] SIL OFL Chinese fonts: {found_fonts}/{len(fonts)} in {FONTS_DIR} (see docs/FONTS.md)")

    node = shutil.which("node")
    if node:
        ver = subprocess.run([node, "--version"], capture_output=True, text=True).stdout.strip()
        print(f"[INFO    ] Node version: {ver}")

    print("-" * 64)
    if ok:
        print("READY: Core runtime checks passed! Try: python core/qc_pack.py --html examples/minimal_scene.html --start 0 --end 6 --w 1920 --h 1080 --out ./_qc_demo")
        return 0
    print("ACTION NEEDED: Install the [MISSING] items above before running qc_pack.py / rendering.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
