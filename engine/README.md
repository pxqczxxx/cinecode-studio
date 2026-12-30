# 高速采集、混音与封装引擎（`engine/`）

面向**程序化 HTML/Canvas2D/WebGL2 视频**的跨平台自动化渲染与广播级混音流水线（所有路径均通过 `engine/env_paths.mjs` 与 `core/env_paths.py` 自动发现或经环境变量覆盖）。

| 模块 | 职责 | 说明 |
| --- | --- | --- |
| `env_paths.mjs` | 跨平台二进制发现 | 自动定位 `ffmpeg` / `ffprobe` / `Chrome` / `assets/fonts` |
| `parallel_tts.mjs` | 并发 TTS 旁白生成 | 默认 5 路并发调 Gemini TTS API（`GEMINI_API_KEY`）并生成 `timeline.json`；也支持 `CINECODE_TTS_SCRIPT` 接入任意本地 TTS |
| `fast_capture.mjs` | 多进程并行 Chrome 采集 | 并行 Worker Pool + GPU 加速 + 静态帧复用（`holdFrame`）+ 矢量点击反馈 |
| `audio_master.py` | 广播级混音 + ASS 字幕 | 80Hz 高通 + 动态压缩 + 前瞻侧链闪避 + `-14 LUFS` 归一化 + SIL OFL 思源黑体 ASS 字幕 |
| `fast_assemble.mjs` | 高速封装 + 一图质检 | `libx264` 封装 + 烧录 ASS 字幕 + 自动输出 `qc_contact_sheet.jpg` 与响度校验 |
| `turbo_render.py` | 多分片 WebCodecs GPU 渲染 | 可选重型引擎：浏览器内 `VideoDecoder`/`VideoEncoder` 并发分片直出 H.264 Annex-B |
| `turbo_audio.py` | Python 并发 TTS + 混音 | 可选重型引擎：带 SHA-256 缓存的并发 TTS 与 `-1.5 dBFS` 真峰值限幅混音 |
| `turbo_factory.py` | 一站式流水线编排示例 | 串联预审、TTS、渲染与 `ffprobe` 终检（按自己项目目录结构改写调用） |

> 提示：入门朋友可以先从 `examples/minimal_scene.html` + `core/qc_pack.py` 开始跑通，确认环境 OK 后再按需启用 `turbo_*` 与 TTS API。
