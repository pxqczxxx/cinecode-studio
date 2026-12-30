# CineCode Studio v3.0 — 统一风格渲染器 SDK & 电影精雕工具链

> 解决 AI 写视频最常见的三个毛病：**锁了色板但画风撕裂、平涂矢量像 PPT、工程满分但画面廉价**。

## 1. 模块总览

| 模块路径 | 全局对象 | 职责与核心原语 |
| --- | --- | --- |
| `renderers/common.js` | `window.STUDIO_RENDER` | SIL OFL 开源商用字体注入、确定性 PRNG/FBM 噪声、`drawLitShape`（主光/背光/轮廓逆光三面体）、`drawAtmosphericHaze`、`getSafeLayout`（16:9 & 9:16 安全区） |
| `renderers/firewatch.js` | `window.FirewatchRenderer` | 落日/暮紫/雪山破晓 3 套大气透视色板、松林剪影、`drawParallaxRidge`、分层雾带、飞鸟与丝带字幕 |
| `renderers/felt.js` | `window.FeltRenderer` | 程序化羊毛纤维织物、`drawPlushFelt`、`drawWoodButton`、`drawTwistedYarn`、15fps 手工定格微抖 |
| `renderers/woodcut.js` | `window.WoodcutRenderer` | 棉纸纹、15fps 压印油墨噪点、`drawSdfHatchedSky`、`drawGougeLine`、`fillContourHatch`、`drawStoneSeal` |
| `renderers/hd_pixel.js` | `window.HDPixelRenderer` | 离屏整数像素层、Bayer 4×4 抖动、`blitParallaxStrip`、`drawWaterReflection`、体积光锥与像素字幕框 |
| `renderers/volumetric.js` | `window.VolumetricRenderer` | Three.js PMREM HDR 棚拍反射 + 丁达尔光柱 `drawTyndallShaft`、尘埃粒子与黑曜石金框字幕 |
| `renderers/ink_wash.js` | `window.InkWashRenderer` | 洒金宣纸滤镜、青绿矿物山峦、流云、飞鹤、竖排题字、朱砂篆章与绫边装裱 |
| `renderers/collage.js` | `window.CollageRenderer` | 切割垫桌板、手撕毛边纸片、锯齿美纹纸胶带、邮票、报刊剪报与 12fps 定格抖动 |
| `renderers/blueprint.js` | `window.BlueprintRenderer` | 普鲁士蓝晒棉纸、`drawIsoBorder`、`drawSectionHatch`、`drawDimension`、`drawInvoluteGear` 与精确啮合齿轮 |
| `renderers/vaporwave.js` | `window.VaporwaveRenderer` | 1980s 蒸汽波切片落日、透视霓虹网格、反光公路、海岸城市与棕榈剪影 |
| `renderers/impasto_cinema.js` | `window.ImpastoCinema` | 表现主义厚涂底图 + 预解码 AI 视频帧（LRU `ImageBitmap` 缓存）+ 60fps VFX 合成引擎 |
| `renderers/webgl_post.js` | `window.CinemaPostFX` | 4-Pass WebGL2 后处理：高斯 Bloom & Halation、边缘微色差、纸/布纹法线浮雕、确定性胶片颗粒、Filmic 与暗角 |
| `core/rig_kit.js` | `window.RIG` | `solveTwoBoneIK`、`traceTaperedLimb`、`sampleWheelContact`、前庭稳像、风动飘带与 `renderAssetSheet` |
| `core/qc_pack.py` | CLI 工具 | 零 Playwright 动态审片：2x 始/中/末三帧、`390px` 手机静音遮挡图、`8fps` 动态 WebP 与锚点对比板 |
| `core/blender_kit.py` | CLI + Blender API | 可选无头 Blender 4.5 LTS（Eevee Next / Cycles + Grease Pencil v3 `LINEART` 三转二） |

---

## 2. 最小接入骨架（HTML 场景标准契约）

```html
<canvas id="src" width="1920" height="1080" style="display:none;"></canvas>
<canvas id="out" width="1920" height="1080" data-output="true"></canvas>

<script src="../renderers/common.js"></script>
<script src="../renderers/woodcut.js"></script>
<script src="../renderers/webgl_post.js"></script>
<script src="../core/rig_kit.js"></script>
<script>
  const R = window.STUDIO_RENDER;
  const ready = R.ensureOFLFonts("..");
  const src = document.getElementById("src"), ctx = src.getContext("2d");
  const post = new window.CinemaPostFX({ width: 1920, height: 1080, fps: 60, preset: "woodcut", targetCanvas: document.getElementById("out") });
  const style = new window.WoodcutRenderer(1920, 1080);

  window.STUDIO_OUTPUT_CANVAS = post.canvas;
  window.qcReady = () => ready;
  window.renderFrame = function (fi) {
    const t = fi / 60;
    style.drawPaperBase(ctx);
    // 在此调用 style 与 RIG 绘制当前帧
    style.drawSubtitle(ctx, "字幕要吃透同一套材质", { y: R.getSafeLayout(1920, 1080).subtitleY });
    post.render(src, fi);
  };
</script>
```

---

## 3. 动态 QC 与锚点审片命令

```bash
# 1) HTML 场景审片（示例文件必须位于 CINECODE_WORKSPACE / 仓库根目录下）
python core/qc_pack.py \
  --html examples/minimal_scene.html \
  --start 0 --end 6 --w 1920 --h 1080 --out ./qc_demo

# 2) 对已渲染 MP4 直接抽检
python core/qc_pack.py \
  --mp4 ./output/final.mp4 \
  --start 0 --end 8 --out ./qc_mp4
```

可选：安装 Blender 4.5 LTS 并设置 `CINECODE_BLENDER` 后，可调用 `core/blender_kit.py` 做真 3D 摄像机穿梭与手绘描边三转二。
