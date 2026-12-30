"""Cross-platform path and binary discovery helpers for CineCode Studio.

Override any location with environment variables:
  - CINECODE_WORKSPACE : root directory served by local preview/render HTTP servers (defaults to repo root)
  - CINECODE_FFMPEG    : path to ffmpeg executable
  - CINECODE_FFPROBE   : path to ffprobe executable
  - CINECODE_CHROME    : path to Chrome / Chromium executable
  - CINECODE_BLENDER   : path to Blender executable (optional, 3D-to-2D only)
  - CINECODE_FONTS_DIR : path to SIL OFL fonts directory (defaults to <repo>/assets/fonts)
"""
from __future__ import annotations

import os
import shutil
import sys
from pathlib import Path

STUDIO_ROOT = Path(__file__).resolve().parents[1]
WORKSPACE_ROOT = Path(os.environ.get("CINECODE_WORKSPACE") or STUDIO_ROOT).resolve()
FONTS_DIR = Path(os.environ.get("CINECODE_FONTS_DIR") or (STUDIO_ROOT / "assets" / "fonts")).resolve()
CACHE_DIR = STUDIO_ROOT / ".cache"


def _first_existing(candidates: list[str | Path | None]) -> str | None:
    for c in candidates:
        if not c:
            continue
        p = Path(c)
        if p.exists():
            return str(p)
    return None


def find_ffmpeg() -> str:
    env = os.environ.get("CINECODE_FFMPEG", "").strip()
    if env:
        return env
    found = shutil.which("ffmpeg")
    if found:
        return found
    local_bin = _first_existing([
        STUDIO_ROOT / "tools" / "ffmpeg" / "bin" / ("ffmpeg.exe" if sys.platform == "win32" else "ffmpeg"),
        WORKSPACE_ROOT / "tools" / "ffmpeg" / "bin" / ("ffmpeg.exe" if sys.platform == "win32" else "ffmpeg"),
    ])
    return local_bin or "ffmpeg"


def find_ffprobe() -> str:
    env = os.environ.get("CINECODE_FFPROBE", "").strip()
    if env:
        return env
    found = shutil.which("ffprobe")
    if found:
        return found
    local_bin = _first_existing([
        STUDIO_ROOT / "tools" / "ffmpeg" / "bin" / ("ffprobe.exe" if sys.platform == "win32" else "ffprobe"),
        WORKSPACE_ROOT / "tools" / "ffmpeg" / "bin" / ("ffprobe.exe" if sys.platform == "win32" else "ffprobe"),
    ])
    return local_bin or "ffprobe"


def find_chrome() -> str | None:
    env = os.environ.get("CINECODE_CHROME", "").strip()
    if env and Path(env).exists():
        return env
    for cmd in ("google-chrome", "chromium", "chromium-browser", "chrome", "msedge"):
        found = shutil.which(cmd)
        if found:
            return found
    if sys.platform == "win32":
        pf = os.environ.get("ProgramFiles", r"C:\Program Files")
        pfx86 = os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")
        local_app = os.environ.get("LOCALAPPDATA", "")
        return _first_existing([
            Path(pf) / "Google" / "Chrome" / "Application" / "chrome.exe",
            Path(pfx86) / "Google" / "Chrome" / "Application" / "chrome.exe",
            Path(local_app) / "Google" / "Chrome" / "Application" / "chrome.exe" if local_app else None,
            Path(pfx86) / "Microsoft" / "Edge" / "Application" / "msedge.exe",
            Path(pf) / "Microsoft" / "Edge" / "Application" / "msedge.exe",
        ])
    if sys.platform == "darwin":
        return _first_existing([
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        ])
    return _first_existing([
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
    ])


def find_blender() -> str | None:
    env = os.environ.get("CINECODE_BLENDER", "").strip()
    if env and Path(env).exists():
        return env
    found = shutil.which("blender")
    if found:
        return found
    if sys.platform == "win32":
        pf = Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Blender Foundation"
        if pf.exists():
            matches = sorted(pf.glob("Blender */blender.exe"), reverse=True)
            if matches:
                return str(matches[0])
    if sys.platform == "darwin":
        return _first_existing(["/Applications/Blender.app/Contents/MacOS/Blender"])
    return _first_existing(["/usr/bin/blender", "/snap/bin/blender"])


def find_font(rel_path: str) -> Path:
    return FONTS_DIR / rel_path
