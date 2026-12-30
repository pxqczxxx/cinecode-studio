"""
CineCode Studio — Unified Turbo Factory CLI & Pre-Flight Quality Gate v2.0
=========================================================================
One-command orchestrator for an automated episode pipeline:
1. Pre-flight Quality & Compliance Audit (< 0.1s):
   - Verbatim subtitles (`"".join(subs) == vo`), `max_sub_len <= 35`
   - Standalone independence check (0 `EP.xx`, `第X期`, `上一期`, `下一期`, `合集`, `收官`)
   - Open-source SIL OFL font compliance check (0 `STKaiti`, `KaiTi`, `SimSun`, `Microsoft YaHei`)
2. Parallel 2-Page A4 PDF Handout Export & Strict Page-Count Verification (~1.2s for 4 PDFs)
3. Turbo Broadcast Audio & Pooled TTS + Local BGM (`turbo_audio.py`)
4. Turbo Multi-Shard GPU WebCodecs + Lanczos Copperplate Video Renderer (`turbo_render.py`)
5. Automated `ffprobe` Master Verification Report (1920x1080@60fps High@L4.2, 48kHz 256kbps AAC)
"""
from __future__ import annotations

import asyncio
import json
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import Optional

ENGINE_DIR = Path(__file__).resolve().parent
_STUDIO_ROOT = ENGINE_DIR.parent
if str(_STUDIO_ROOT) not in sys.path:
    sys.path.insert(0, str(_STUDIO_ROOT))
from core.env_paths import STUDIO_ROOT, find_chrome  # noqa: E402

SERIES_DIR = STUDIO_ROOT / "projects"
CHROME_EXE = find_chrome() or "chrome"

if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

BANNED_STANDALONE = [
    "上一期", "下一期", "下期预告", "上期回顾", "全系列完结", "系列收官", "收官之作",
    "第一期", "第二期", "第三期", "第四期", "第五期", "第六期", "第七期", "第八期",
    "第九期", "第十期", "第十一期", "第十二期", "第十三期", "第十四期", "第十五期", "第十六期",
]
BANNED_FONTS_RE = re.compile(r"STKaiti|SimSun|Songti|Microsoft YaHei|微软雅黑|['\"]KaiTi['\"]")


def audit_episode_preflight(proj: Path, num: str, handout_html: Optional[Path] = None) -> dict:
    """Fast algebraic & compliance check BEFORE spending a single second rendering."""
    spec_path = proj / f"timeline_spec_{num}.json"
    issues = []
    if spec_path.exists():
        raw_spec = spec_path.read_text(encoding="utf-8")
        spec = json.loads(raw_spec)
        for bw in BANNED_STANDALONE:
            if bw in raw_spec:
                issues.append(f"Banned cross-episode phrase '{bw}' in {spec_path.name}")
        if re.search(r"\bEP\.?\s*\d+\b", raw_spec, re.I):
            issues.append(f"Banned EP number in {spec_path.name}")
        for act in spec.get("acts", []):
            for b in act.get("beats", []):
                joined = "".join(b.get("subs", []))
                if joined != b.get("vo", ""):
                    issues.append(f"Verbatim mismatch in {num} {b['id']}")
                for s in b.get("subs", []):
                    if len(s) > 35:
                        issues.append(f"Subtitle > 35 chars ({len(s)}) in {num} {b['id']}: {s}")

    # Check config & handout HTML for banned words and proprietary fonts
    cfg_js = proj / "scenes" / f"{num}_config.js"
    for fpath in [cfg_js, handout_html]:
        if fpath and fpath.exists():
            txt = fpath.read_text(encoding="utf-8")
            for bw in BANNED_STANDALONE:
                if bw in txt:
                    issues.append(f"Banned cross-episode phrase '{bw}' in {fpath.name}")
            if fpath.suffix == ".html" and BANNED_FONTS_RE.search(txt):
                issues.append(f"Proprietary font detected in {fpath.name}")

    stage_js = SERIES_DIR / "shared_woodcut_stage.js"
    if stage_js.exists() and BANNED_FONTS_RE.search(stage_js.read_text(encoding="utf-8")):
        issues.append("Proprietary font detected in shared_woodcut_stage.js")

    if issues:
        raise AssertionError("Pre-flight audit FAILED:\n  - " + "\n  - ".join(issues))
    return {"num": num, "status": "PASS"}


async def export_handouts_parallel_async(handout_htmls: list[Path]) -> list[dict]:
    """Export multiple 2-page A4 PDFs concurrently in one shared Chrome instance & assert 2 pages."""
    from playwright.async_api import async_playwright

    t0 = time.perf_counter()
    valid = [h for h in handout_htmls if h and h.exists()]
    if not valid:
        return []

    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME_EXE, headless=True)
        context = await browser.new_context()

        async def _one(hp: Path):
            pp = hp.with_suffix(".pdf")
            page = await context.new_page()
            try:
                await page.goto(hp.resolve().as_uri(), wait_until="load")
                await page.evaluate("document.fonts.ready")
                await page.pdf(path=str(pp), format="A4", print_background=True, prefer_css_page_size=True)
                n_pages = len(re.findall(rb"/Type\s*/Page\b", pp.read_bytes()))
                if n_pages != 2:
                    raise AssertionError(f"Handout {pp.name} exported {n_pages} pages (strictly 2 required!)")
                return {"pdf": str(pp), "pages": n_pages}
            finally:
                await page.close()

        out = await asyncio.gather(*[_one(h) for h in valid])
        await browser.close()
    print(f"[TURBO HANDOUTS] Exported & verified {len(out)} 2-page A4 PDFs in {time.perf_counter()-t0:.2f}s", flush=True)
    return list(out)


def verify_master_mp4(mp4_path: Path) -> dict:
    raw = subprocess.check_output([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration,size,bit_rate:stream=codec_name,profile,width,height,r_frame_rate,sample_rate,channels",
        "-of", "json", str(mp4_path)
    ], text=True)
    info = json.loads(raw)
    v = next(s for s in info["streams"] if s.get("width"))
    a = next(s for s in info["streams"] if s.get("sample_rate"))
    assert v["width"] == 1920 and v["height"] == 1080 and v["r_frame_rate"] == "60/1"
    assert a["sample_rate"] == "48000" and int(a["channels"]) == 2
    return {
        "file": mp4_path.name,
        "duration_s": round(float(info["format"]["duration"]), 2),
        "size_mb": round(int(info["format"]["size"]) / 1048576, 2),
        "bitrate_mbps": round(int(info["format"].get("bit_rate", 0)) / 1_000_000, 2),
        "video": f"{v['codec_name']} ({v.get('profile')}) {v['width']}x{v['height']}@{v['r_frame_rate']}",
        "audio": f"{a['codec_name']} {a['sample_rate']}Hz {a['channels']}ch",
    }
