# 本地纯音乐 BGM 曲库说明（`assets/music/`）

为保持仓库轻量且避免音乐授权纠纷，本仓库**不包含** `.mp3` / `.wav` 音频文件，只提供统一响度归一化与等功率循环拼接辅助模块 [bgm_library.py](./bgm_library.py)。

## 使用方法

1. 将你自己拥有合法商用/使用授权的纯器乐 BGM（`.mp3` 或 `.wav`）放入本目录；
2. 新建 `assets/music/MUSIC_LIBRARY.json` 索引（示例结构）：

```json
{
  "tracks": [
    {
      "id": "01_ambient_piano",
      "mood": "warm_intro",
      "file": "01_ambient_piano.mp3",
      "title_en": "Morning Window",
      "title_zh": "晨窗钢琴",
      "best_for": "科普/叙述/温暖收尾",
      "aliases": ["piano", "钢琴"]
    }
  ]
}
```

3. 在音频脚本里调用：

```python
from assets.music.bgm_library import load_bgm_bed

bgm_stereo = load_bgm_bed(
    mood="warm_intro",
    target_dur_s=120.0,
    sr=48000,
    target_lufs=-16.5,
    crossfade_s=4.0,
)
```

也可以在单集目录放置 `assets/bgm_custom.mp3` 并通过 `override_path` 覆盖默认曲目。
