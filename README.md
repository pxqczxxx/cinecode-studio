# CineCode Studio

**English** · [简体中文](./README_CN.md)

[![CI](https://github.com/pxqczxxx/cinecode-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/pxqczxxx/cinecode-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Python 3.12+](https://img.shields.io/badge/Python-3.12+-3776ab.svg)](./pyproject.toml)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18+-339933.svg)](./package.json)

A portable, cross-platform **AI-agent-friendly video production framework** for deterministic code-driven (HTML / Canvas2D / WebGL2) and hybrid-media filmmaking. Built to be cloned and handed directly to your own coding agent (Gemini, Claude Code, Cursor, Codex, etc.).

What's inside:
- **Production SOP & Anti-Drift Rules** (`STANDARDS.md`, `WORKFLOW.md`, `director/DIRECTOR_SYSTEM_PROMPT.md`, `crew/CREW_ARCHITECTURE.md`): Dual-track A/B grading, Look-Dev-first hero-frame lock, single-art-director serial scene authoring, and anchored silent mobile critique.
- **Unified Style Renderer SDK** (`renderers/`): 10 procedural style/compositing modules (`firewatch`, `felt`, `woodcut`, `hd_pixel`, `volumetric`, `ink_wash`, `collage`, `blueprint`, `vaporwave`, `impasto_cinema`) + 4-pass WebGL2 film post-FX (`webgl_post.js`).
- **2D Rig & Dynamic QC Pack** (`core/`): Analytic 2-Bone IK (`rig_kit.js`), headless Chrome dynamic critique pack (`qc_pack.py`: 2x triplet frames, 390px silent mobile safe-zone overlay, 8fps motion preview), and optional Blender 4.5 LTS 3D-to-2D bridge (`blender_kit.py`).
- **Capture, Mix & Assemble Engines** (`engine/`): Cross-platform parallel Chrome capture, FFmpeg `-14 LUFS` sidechain mastering with OFL ASS subtitles, and optional concurrent Gemini TTS + WebCodecs GPU sharding.

> No heavy font, music, video, API-key, or personal business files are committed. All paths resolve dynamically via `core/env_paths.py` and `engine/env_paths.mjs`.

## Quick Start (5 Minutes)

```bash
git clone https://github.com/pxqczxxx/cinecode-studio.git
cd cinecode-studio
python -m pip install -r requirements.txt

# 1. Check local tools (Python, Pillow, NumPy, FFmpeg, Chrome, Node, optional OFL fonts / Blender)
python scripts/doctor.py

# 2. Run dynamic QC on the zero-dependency 6s 1080p60 demo scene
python core/qc_pack.py \
  --html examples/minimal_scene.html \
  --start 0 --end 6 --w 1920 --h 1080 --out ./_qc_demo
```

Environment overrides (all optional — see `.env.example`): `CINECODE_WORKSPACE`, `CINECODE_FFMPEG`, `CINECODE_FFPROBE`, `CINECODE_CHROME`, `CINECODE_BLENDER`, `CINECODE_FONTS_DIR`, `GEMINI_API_KEY`.

For fonts, see [docs/FONTS.md](./docs/FONTS.md). For recommended upstream tools (not vendored here) and multi-platform publishing with [creator-mcp-oss](https://github.com/pxqczxxx/creator-mcp-oss), see [docs/ECOSYSTEM.md](./docs/ECOSYSTEM.md).

## For AI Agents

```yaml
name: cinecode-studio
kind: code-driven-and-hybrid-video-production-framework
license: MIT
cross_platform: true
required_runtime: [python>=3.11, pillow, numpy, ffmpeg, chrome-or-chromium]
optional_runtime: [node>=18, playwright, blender>=4.5, GEMINI_API_KEY]
best_for:
  - Deterministic frame-pure Canvas2D/WebGL2 video production by coding agents
  - Preventing style drift across scenes via shared material renderers and serial authoring
  - Automated visual QC with 390px silent mobile overlays and 8fps motion strips
not_for:
  - GUI drag-and-drop editing tools
  - Bundled commercial music or font packs
quickstart_files:
  - examples/minimal_scene.html
  - scripts/doctor.py
  - core/qc_pack.py
  - renderers/README.md
  - director/DIRECTOR_SYSTEM_PROMPT.md
```

## Support

If this framework or its production playbook helps you ship cleaner videos faster, a **Star** is genuinely appreciated.

## License

Original code and docs are [MIT licensed](./LICENSE). Third-party notices: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
