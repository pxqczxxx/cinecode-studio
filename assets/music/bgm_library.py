"""
CineCode Studio — Local Instrumental BGM Library Helper
========================================================
Provides loudness-normalized, 48kHz stereo, equal-power crossfade-looped
instrumental BGM beds sourced from your local `assets/music/` directory
(drop your own royalty-free MP3/WAV tracks + `MUSIC_LIBRARY.json`).

Usage:
    from assets.music.bgm_library import load_bgm_bed

    bgm_stereo = load_bgm_bed(
        mood="oriental_ink_guqin",
        target_dur_s=total_dur,
        override_path=os.path.join(ep_dir, "assets", "bgm_custom.mp3"),
        sr=48000,
        target_lufs=-16.5,
        crossfade_s=4.0,
    )
"""
from __future__ import annotations

import json
import os
import subprocess
import sys as _sys
from pathlib import Path
from typing import Optional

import numpy as np

_STUDIO_ROOT = Path(__file__).resolve().parents[2]
if str(_STUDIO_ROOT) not in _sys.path:
    _sys.path.insert(0, str(_STUDIO_ROOT))
from core.env_paths import find_ffmpeg  # noqa: E402

MUSIC_DIR = Path(__file__).resolve().parent
CATALOG_PATH = MUSIC_DIR / "MUSIC_LIBRARY.json"
FFMPEG = find_ffmpeg()


def load_catalog() -> dict:
    if not CATALOG_PATH.exists():
        raise FileNotFoundError(f"Music library catalog not found: {CATALOG_PATH}")
    return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))


def resolve_track(mood_or_id: str) -> dict:
    """Resolve a track by id, mood key, alias (EN/ZH), or filename substring."""
    cat = load_catalog()
    tracks = cat.get("tracks", [])
    if not tracks:
        raise RuntimeError("MUSIC_LIBRARY.json contains no tracks.")
    q = (mood_or_id or "").strip().lower()
    if not q:
        return tracks[0]

    for tr in tracks:
        if q in (tr["id"].lower(), tr["mood"].lower(), tr["file"].lower(), tr["title_en"].lower()):
            return tr
        if any(q == a.lower() for a in tr.get("aliases", [])):
            return tr
    for tr in tracks:
        hay = " ".join([
            tr["id"], tr["mood"], tr["title_en"], tr["title_zh"], tr["best_for"],
            *tr.get("aliases", [])
        ]).lower()
        if q in hay:
            return tr
    return tracks[0]


def _decode_stereo_f64(path: Path, sr: int = 48000) -> np.ndarray:
    raw = subprocess.check_output([
        FFMPEG, "-y", "-loglevel", "error",
        "-i", str(path),
        "-ac", "2", "-ar", str(sr), "-f", "f32le", "pipe:1"
    ])
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64).reshape(-1, 2)


def _trim_outer_silence(stereo: np.ndarray, sr: int, thresh: float = 0.0025) -> np.ndarray:
    mono = np.max(np.abs(stereo), axis=1)
    idx = np.where(mono > thresh)[0]
    if len(idx) == 0:
        return stereo
    pad = int(0.08 * sr)
    lo = max(0, int(idx[0]) - pad)
    hi = min(len(stereo), int(idx[-1]) + pad)
    return stereo[lo:hi]


def _loop_with_crossfade(stereo: np.ndarray, n_target: int, sr: int, crossfade_s: float = 4.0) -> np.ndarray:
    """Loop a stereo track to exact sample length using equal-power cos/sin crossfades."""
    n_src = len(stereo)
    if n_src >= n_target:
        out = stereo[:n_target].copy()
    else:
        cf = min(int(crossfade_s * sr), n_src // 4)
        if cf < 1024:
            reps = (n_target // n_src) + 1
            out = np.tile(stereo, (reps, 1))[:n_target].copy()
        else:
            t = np.linspace(0.0, np.pi * 0.5, cf, dtype=np.float64)[:, None]
            fade_out = np.cos(t)
            fade_in = np.sin(t)
            chunks = [stereo[:-cf]]
            cur_len = len(stereo) - cf
            while cur_len < n_target:
                overlap = stereo[-cf:] * fade_out + stereo[:cf] * fade_in
                chunks.append(overlap)
                chunks.append(stereo[cf:-cf])
                cur_len += n_src - cf
            chunks.append(stereo[-cf:])
            out = np.concatenate(chunks, axis=0)[:n_target].copy()

    # Smooth 0.15s intro fade-in and 2.5s musical outro fade-out
    fi = min(int(0.15 * sr), len(out))
    fo = min(int(2.5 * sr), len(out))
    out[:fi] *= np.linspace(0.0, 1.0, fi)[:, None]
    out[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    return out


def load_bgm_bed(
    mood: str,
    target_dur_s: float,
    override_path: Optional[str] = None,
    sr: int = 48000,
    target_lufs: float = -16.5,
    crossfade_s: float = 4.0,
) -> tuple[np.ndarray, dict]:
    """
    Load a loudness-leveled, seamlessly looped 48kHz stereo BGM bed without any API call.

    Returns:
        (bgm_stereo: np.ndarray[N, 2], track_meta: dict)
    """
    n_target = int(round(target_dur_s * sr))

    if override_path and os.path.exists(override_path) and os.path.getsize(override_path) > 50000:
        src_path = Path(override_path)
        meta = {
            "id": "custom_override",
            "file": src_path.name,
            "title_en": src_path.stem,
            "title_zh": "单期特供 Ultra 权益配乐",
            "integrated_lufs": -12.0,
        }
    else:
        meta = resolve_track(mood)
        src_path = MUSIC_DIR / meta["file"]
        if not src_path.exists():
            raise FileNotFoundError(f"BGM library file missing: {src_path}")

    raw = _trim_outer_silence(_decode_stereo_f64(src_path, sr=sr), sr=sr)

    # Loudness-normalize from measured EBU R128 LUFS to consistent pre-ducking master level
    measured_lufs = float(meta.get("integrated_lufs", -12.0))
    gain = 10.0 ** ((target_lufs - measured_lufs) / 20.0)
    leveled = raw * gain
    peak = float(np.max(np.abs(leveled)))
    if peak > 0.85:
        leveled *= (0.85 / peak)

    bed = _loop_with_crossfade(leveled, n_target=n_target, sr=sr, crossfade_s=crossfade_s)
    return bed, meta


if __name__ == "__main__":
    cat = load_catalog()
    print(f"Loaded {len(cat['tracks'])} Google AI Ultra zero-API BGM tracks:")
    for tr in cat["tracks"]:
        bed, meta = load_bgm_bed(tr["mood"], target_dur_s=310.0)
        peak = float(np.max(np.abs(bed)))
        rms = float(np.sqrt(np.mean(bed ** 2)))
        assert bed.shape == (int(round(310.0 * 48000)), 2)
        assert peak <= 0.86, f"Peak too hot: {peak}"
        print(f"  [PASS] {meta['id']:26s} | 310.0s stereo 48kHz | peak={peak:.3f} | rms={rms:.3f} | {meta['title_zh']}")
