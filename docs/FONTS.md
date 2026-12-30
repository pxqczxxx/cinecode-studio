# 免费可商用中文字体配置指南（SIL OFL 1.1）

为保持仓库体积轻量，本仓库**不打包** `.ttf` / `.otf` / `.woff2` 字体文件。推荐将以下三套 SIL OFL 1.1 开源可商用字体下载到本地 `assets/fonts/` 目录（或通过 `CINECODE_FONTS_DIR` 指向任意统一字体目录）：

| 用途 | 字体 | 建议文件名（供 `renderers/common.js` 与 `qc_pack.py` 直接识别） | 官方来源 |
| --- | --- | --- | --- |
| 衬线标题 / 正文 | **Noto Serif SC（思源宋体）** | `assets/fonts/NotoSerifSC-VF.ttf` | https://github.com/notofonts/noto-cjk |
| 楷体强调 / 金句 | **LXGW WenKai（霞鹜文楷）** | `assets/fonts/LXGWWenKai-Regular.ttf`、`LXGWWenKai-Medium.ttf` | https://github.com/lxgw/LxgwWenKai |
| 无衬线 UI / 字幕 | **Noto Sans SC（思源黑体）** | `assets/fonts/ofl_ass/NotoSansSC-Bold.otf`、`NotoSansSC-VF.ttf` | https://github.com/notofonts/noto-cjk |

下载完成后跑一次 `python scripts/doctor.py`，即可确认脚本是否已经找到全部字体。若暂时不放字体，演示页面 `examples/minimal_scene.html` 也会正常用系统默认字体运行。
