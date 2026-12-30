# CineCode Studio

[English](./README.md) · **简体中文**

[![CI](https://github.com/pxqczxxx/cinecode-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/pxqczxxx/cinecode-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Python 3.12+](https://img.shields.io/badge/Python-3.12+-3776ab.svg)](./pyproject.toml)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18+-339933.svg)](./package.json)

一套 **AI Agent 协作 + 代码驱动 / 混合媒介视频制作底座**，方便直接克隆移植到你自己的电脑上：把「导演分镜规范 + 单主美防撕裂流程 + 10 个风格/合成渲染器 SDK + WebGL2 电影后处理 + 2D 双骨 IK 骨架 + 390px 手机静音审片器 + GPU 采集/混音/封装引擎」一次打包好。

> **提前说清预期**：这不是剪映那种点开即用的图形软件，而是**给你的 AI Coding Agent（Gemini / Claude Code / Cursor / Codex 等）配的制片厂框架**。仓库不包含大体积字体、音乐、私有视频素材或任何个人业务数据，全部路径跨平台可配。

---

## 整个流程长这样

```mermaid
flowchart LR
    A["选题与素材调研<br/>(见 docs/ECOSYSTEM.md)"] --> B["导演分镜与定妆<br/>DIRECTOR_SYSTEM_PROMPT.md"]
    B --> C["单主美串行写镜头<br/>renderers/ + core/rig_kit.js"]
    C --> D["动态质检与盲审<br/>core/qc_pack.py (390px静音测)"]
    D --> E["渲染与广播混音<br/>engine/ (FFmpeg / -14 LUFS)"]
    E --> F["人工复核发布<br/>(可选 creator-mcp-oss)"]
```

---

## 依赖分级：哪些必装，哪些按需装

| 模块 | 级别 | 用途 |
| --- | --- | --- |
| **Chrome / Chromium / Edge** | 必装 | 渲染 Canvas2D/WebGL2 画面与 `qc_pack.py` 截图 |
| **Python 3.11+（`pillow`, `numpy`）** | 必装 | `core/qc_pack.py` 审片、音频混音、体检脚本 |
| **FFmpeg / FFprobe** | 必装 | 视频编码、混音、响度归一化与无损封装 |
| **Node.js 18+** | 推荐 | 运行 `engine/fast_capture.mjs`、`fast_assemble.mjs`、`parallel_tts.mjs` |
| **SIL OFL 开源中文字体** | 推荐 | 思源宋体 / 思源黑体 / 霞鹜文楷，详见 [docs/FONTS.md](./docs/FONTS.md) |
| **Playwright (`pip install playwright`)** | 可选 | 仅 `engine/turbo_render.py` / `turbo_factory.py` 多分片 WebCodecs 需要 |
| **`GEMINI_API_KEY`** | 可选 | 仅 `parallel_tts.mjs` / `turbo_audio.py` 调用 Gemini TTS 需要 |
| **Blender 4.5 LTS** | 可选 | 仅 `core/blender_kit.py` 做真 3D 摄像机穿梭与手绘描边三转二需要 |

---

## 朋友 5 分钟移植上手

```bash
# 1. 克隆仓库
git clone https://github.com/pxqczxxx/cinecode-studio.git
cd cinecode-studio

# 2. 安装 Python 基础依赖（可选 playwright / ruff / pytest 见 requirements.txt）
python -m pip install -r requirements.txt

# 3. 一键环境体检（自动检测 Python / Pillow / NumPy / FFmpeg / Chrome / Node / 字体 / Blender）
python scripts/doctor.py

# 4. 立刻看 6 秒可播放演示（双击打开，或配合 qc_pack.py 出审片图）
python core/qc_pack.py \
  --html examples/minimal_scene.html \
  --start 0 --end 6 --w 1920 --h 1080 --out ./_qc_demo
```

> **环境变量（按需覆盖，见 `.env.example`）**：  
> `CINECODE_WORKSPACE`、`CINECODE_FFMPEG`、`CINECODE_FFPROBE`、`CINECODE_CHROME`、`CINECODE_BLENDER`、`CINECODE_FONTS_DIR`、`GEMINI_API_KEY`。

**把这套流程交给你的 AI Agent 时**，直接让它先读这 3 份文档就行：
1. [director/DIRECTOR_SYSTEM_PROMPT.md](./director/DIRECTOR_SYSTEM_PROMPT.md)（总导演十条铁律）
2. [WORKFLOW.md](./WORKFLOW.md)（双轨制 A 精雕 / B 快反闭环）
3. [renderers/README.md](./renderers/README.md)（渲染器 SDK 接入骨架与审片命令）

---

## 目录速览

```text
cinecode-studio/
├── director/DIRECTOR_SYSTEM_PROMPT.md  # 总导演十条铁律（喂给 AI 的核心提示词）
├── crew/CREW_ARCHITECTURE.md           # 五岗反私通与单主美串行架构
├── STANDARDS.md                        # 视频/音频/美学/字体/盲审总规范
├── WORKFLOW.md                         # 双轨制（A 精雕 / B 快反）流程
├── CINEMA_UPGRADE_GUIDE.md             # 电影质感升级复盘 + 可复制开拍指令模板
├── renderers/                          # 10 个风格/合成渲染器 + WebGL2 后处理
├── core/                               # env_paths.py, rig_kit.js, qc_pack.py, blender_kit.py, pipeline.py
├── engine/                             # fast_capture / fast_assemble / parallel_tts / audio_master / turbo_*
├── effects/                            # 转场与动效工具库
├── styles/                             # 9 套风格基准 HTML + registry.json
├── pipeline/                           # HOOK_INTRO_SPEC.md + 通用文案合规巡检 qc.py
├── assets/                             # palettes.json + bgm_library.py（无重型音频/字体二进制）
├── examples/minimal_scene.html         # 零外部依赖 6 秒 1080p60 演示场景
├── scripts/                            # doctor.py 环境体检 + audit_privacy.py 隐私扫描
├── docs/                               # ECOSYSTEM.md 上游工具链接 + FONTS.md 开源字体指南
└── tests/                              # pytest 自动化回归测试
```

---

## 给 AI Agent 的快速摘要

```yaml
name: cinecode-studio
kind: code-driven-and-hybrid-video-production-framework
license: MIT
cross_platform: true
best_for:
  - AI coding agents producing stylized 2D/WebGL2/hybrid videos deterministically
  - Look-dev-first, single-art-director-serial workflows preventing visual drift
  - Automated QC via 2x triplet frames, 390px silent mobile simulation, and 8fps motion preview
not_for:
  - GUI drag-and-drop non-linear video editing (like Premiere or CapCut)
  - Ready-made proprietary music/font bundles (bring your own licensed assets)
key_entrypoints:
  - examples/minimal_scene.html
  - scripts/doctor.py
  - core/qc_pack.py
  - renderers/README.md
  - director/DIRECTOR_SYSTEM_PROMPT.md
related_oss:
  - https://github.com/pxqczxxx/creator-mcp-oss
```

---

## 支持与 Star

如果这套制片框架或者某一段规范文档帮你省了几次返工，欢迎点个 **Star** 收藏，也方便以后朋友找过来对照着用。

## 开源许可与致谢

- 本仓库原创代码与文档采用 [MIT License](./LICENSE)。
- `core/vendor/three.min.js` 等第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
- 外部开源工具生态（`remotion-dev/skills`、`vibe-motion/skills`、`AutoClip`、`Scrapling`、`last30days`、`humanizer`）均仅通过链接推荐，详见 [docs/ECOSYSTEM.md](./docs/ECOSYSTEM.md)。
