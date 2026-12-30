"""
CineCode Studio Engine — audio_master.py
广播级音频母带混音 + 开源思源黑体 ASS 字幕生成器：
1. 人声 80Hz 高通去闷 + 柔滑动态压缩，消除尖刺感
2. 现代科技教育温暖和弦 + 钢琴脉冲 BGM，配真正的前瞻攻击(40ms)/自然释放(280ms)侧链闪避 (-13.5 dB)
3. 精准卡点 UI 点击清脆玻璃拟音 + 幕间微风晶铃转场音
4. FFmpeg loudnorm 广播响度归一化（-14 LUFS，True Peak <= -1.0 dBTP，适配主流视频平台）
5. 严格使用 SIL OFL 1.1 开源思源黑体 (Noto Sans SC Bold) 生成智能防断行 ASS 字幕
"""
import json
import math
import os
import re
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

_STUDIO_ROOT = Path(__file__).resolve().parents[1]
if str(_STUDIO_ROOT) not in sys.path:
    sys.path.insert(0, str(_STUDIO_ROOT))
from core.env_paths import find_ffmpeg  # noqa: E402

SR = 48000
FFMPEG = find_ffmpeg()

def read_wav_mono(path: str) -> np.ndarray:
    # Apply subtle 80Hz highpass + gentle de-harsh polish while decoding to 48kHz float32
    cmd = [
        FFMPEG, "-y", "-loglevel", "error", "-i", path,
        "-af", "highpass=f=80,acompressor=threshold=-18dB:ratio=2.2:attack=10:release=120",
        "-ac", "1", "-ar", str(SR), "-f", "f32le", "pipe:1"
    ]
    raw = subprocess.check_output(cmd)
    return np.frombuffer(raw, dtype=np.float32).copy()

def fmt_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = min(99, int(round((sec - int(sec)) * 100)))
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"

def split_caption_lines(text: str, vo_dur: float, t_start: float):
    raw_clauses = [c.strip() for c in re.split(r"(?<=[。！？；，：])", text) if c.strip()]
    merged = []
    for c in raw_clauses:
        if merged and (len(c) <= 6 or len(merged[-1]) + len(c) <= 24):
            merged[-1] += c
        else:
            merged.append(c)
    total_chars = sum(len(x) for x in merged) or 1
    out = []
    cur = t_start
    for c in merged:
        dur = vo_dur * (len(c) / total_chars)
        clean = c.rstrip("，。；：、")
        out.append((cur, cur + dur, clean))
        cur += dur
    return out

def smooth_sidechain_envelope(voice_abs: np.ndarray, attack_ms=40.0, release_ms=280.0, lookahead_ms=35.0):
    """True studio lookahead attack/release envelope follower."""
    n = len(voice_abs)
    shift = int(lookahead_ms * SR / 1000.0)
    src = np.zeros(n, dtype=np.float64)
    if shift < n:
        src[: n - shift] = voice_abs[shift:]
    # Downsample to 200Hz control rate for instant O(N/240) vectorized IIR envelope!
    hop = 240
    ctrl_len = int(math.ceil(n / hop))
    padded = np.pad(src, (0, ctrl_len * hop - n))
    ctrl_in = padded.reshape(ctrl_len, hop).max(axis=1)
    a_att = math.exp(-1.0 / max(1.0, (attack_ms / 1000.0) * (SR / hop)))
    a_rel = math.exp(-1.0 / max(1.0, (release_ms / 1000.0) * (SR / hop)))
    env = np.zeros(ctrl_len, dtype=np.float64)
    cur = 0.0
    for i in range(ctrl_len):
        x = ctrl_in[i]
        cur = a_att * cur + (1.0 - a_att) * x if x > cur else a_rel * cur + (1.0 - a_rel) * x
        env[i] = cur
    return np.interp(np.arange(n), np.arange(ctrl_len) * hop, env)

def synth_bgm(total_sec: float, cut_times: list[float], click_times: list[float], seed: int = 19):
    n = int(total_sec * SR)
    L = np.zeros(n, dtype=np.float64)
    R = np.zeros(n, dtype=np.float64)

    chords = [
        [174.61, 220.00, 261.63, 329.63, 392.00],  # Fmaj9
        [130.81, 196.00, 246.94, 293.66, 329.63],  # Cmaj9
        [146.83, 220.00, 261.63, 329.63, 440.00],  # Dm9
        [110.00, 164.81, 196.00, 261.63, 329.63],  # Am7
    ]
    bar_sec = 4.0
    num_bars = int(math.ceil(total_sec / bar_sec))

    for b in range(num_bars):
        ch = chords[b % len(chords)]
        i0 = int(b * bar_sec * SR)
        i1 = min(n, int((b + 1.12) * bar_sec * SR))
        if i0 >= n:
            break
        lt = np.arange(i1 - i0, dtype=np.float64) / SR
        env = np.sin(np.pi * np.clip(lt / (bar_sec * 1.12), 0, 1)) ** 1.3
        pl = np.zeros_like(lt)
        pr = np.zeros_like(lt)
        for idx, f in enumerate(ch[:4]):
            det = 1.0 + (idx - 1.5) * 0.0016
            pl += 0.13 * np.sin(2 * np.pi * f * lt) + 0.035 * np.sin(2 * np.pi * f * 2 * lt)
            pr += 0.13 * np.sin(2 * np.pi * f * det * lt) + 0.035 * np.sin(2 * np.pi * f * 2 * det * lt)
        L[i0:i1] += pl * env * 0.24
        R[i0:i1] += pr * env * 0.24

    step = 0.5
    pattern = [0, 2, 3, 4, 2, 1, 3, 2]
    for s in range(int(total_sec / step)):
        t0 = s * step
        ch = chords[int(t0 / bar_sec) % len(chords)]
        freq = ch[pattern[s % len(pattern)]] * (2.0 if s % 8 == 3 else 1.0)
        i0 = int(t0 * SR)
        i1 = min(n, i0 + int(1.6 * SR))
        if i0 >= n:
            break
        lt = np.arange(i1 - i0, dtype=np.float64) / SR
        env = (1.0 - np.exp(-lt / 0.01)) * np.exp(-lt / 0.42)
        tone = (0.76 * np.sin(2 * np.pi * freq * lt) +
                0.18 * np.sin(2 * np.pi * freq * 2 * lt) * np.exp(-lt / 0.18)) * env
        pan = 0.5 + 0.22 * math.sin(s * 0.7)
        L[i0:i1] += tone * (1.0 - pan) * 0.24
        R[i0:i1] += tone * pan * 0.24

    for k in range(0, int(total_sec / 0.5), 2):
        i0 = int(k * 0.5 * SR)
        i1 = min(n, i0 + int(0.14 * SR))
        if i0 < n:
            lt = np.arange(i1 - i0, dtype=np.float64) / SR
            f_inst = 48.0 + 90.0 * np.exp(-lt / 0.018)
            kick = np.sin(2 * np.pi * np.cumsum(f_inst) / SR) * np.exp(-lt / 0.05) * 0.18
            L[i0:i1] += kick
            R[i0:i1] += kick

    sfx_L = np.zeros(n, dtype=np.float64)
    sfx_R = np.zeros(n, dtype=np.float64)
    rng = np.random.default_rng(seed)
    for ct in click_times:
        i0 = int(max(0, ct) * SR)
        i1 = min(n, i0 + int(0.06 * SR))
        if i0 >= n:
            continue
        lt = np.arange(i1 - i0, dtype=np.float64) / SR
        tap = (0.65 * np.sin(2 * np.pi * 1720 * lt) * np.exp(-lt / 0.008) +
               0.35 * np.sin(2 * np.pi * 940 * lt) * np.exp(-lt / 0.014)) * 0.20
        sfx_L[i0:i1] += tap
        sfx_R[i0:i1] += tap

    for idx, ct in enumerate(cut_times):
        i0 = int(max(0, ct - 0.06) * SR)
        i1 = min(n, i0 + int(0.36 * SR))
        if i0 >= n:
            continue
        lt = np.arange(i1 - i0, dtype=np.float64) / SR
        f0 = 783.99 if idx % 2 == 0 else 880.0
        chime = np.sin(2 * np.pi * f0 * lt) * (1.0 - np.exp(-lt / 0.006)) * np.exp(-lt / 0.12) * 0.09
        w_env = np.sin(np.pi * np.clip(lt / 0.22, 0, 1)) ** 1.8 * (lt < 0.22)
        whoosh = np.convolve(rng.standard_normal(len(lt)), np.ones(10) / 10, mode="same") * w_env * 0.06
        sfx_L[i0:i1] += chime + whoosh
        sfx_R[i0:i1] += chime + whoosh

    return L, R, sfx_L, sfx_R

def master_audio_and_subs(base_dir: str, xfade: float = 0.30, target_lufs: float = -14.0):
    timeline_json = os.path.join(base_dir, "timeline.json")
    clicks_json = os.path.join(base_dir, "clicks.json")
    raw_wav = os.path.join(base_dir, "_raw_mix.wav")
    out_wav = os.path.join(base_dir, "master_audio.wav")
    out_ass = os.path.join(base_dir, "subtitles.ass")

    with open(timeline_json, "r", encoding="utf-8") as f:
        timeline = json.load(f)

    click_events = []
    if os.path.exists(clicks_json):
        with open(clicks_json, "r", encoding="utf-8") as f:
            click_events = json.load(f)

    scene_starts, cut_times = [], []
    cur = 0.0
    for i, sc in enumerate(timeline):
        scene_starts.append(cur)
        if i > 0:
            cut_times.append(cur)
        cur += sc["sceneDur"] - (xfade if i < len(timeline) - 1 else 0.0)
    total_sec = round(cur, 3)

    start_map = {timeline[i]["id"]: scene_starts[i] for i in range(len(timeline))}
    global_clicks = [start_map[ev["scene"]] + ev["t"] for ev in click_events if ev["scene"] in start_map]

    n = int(total_sec * SR)
    vo_buf = np.zeros(n, dtype=np.float64)
    voice_env = np.zeros(n, dtype=np.float64)
    ass_events = []

    for i, sc in enumerate(timeline):
        wav = read_wav_mono(sc["wav"])
        rms = float(np.sqrt(np.mean(wav ** 2)) + 1e-8)
        wav = wav * (0.20 / rms)
        wav = np.tanh(wav * 1.08) * 0.90

        t_vo = scene_starts[i] + 0.18
        i0 = int(t_vo * SR)
        i1 = min(n, i0 + len(wav))
        if i0 < n:
            seg = wav[: i1 - i0]
            vo_buf[i0:i1] += seg
            voice_env[i0:i1] = np.maximum(voice_env[i0:i1], np.abs(seg))

        for cs, ce, txt in split_caption_lines(sc["text"], sc["voDur"], t_vo):
            ass_events.append((cs, ce, txt))

    smooth_v = smooth_sidechain_envelope(voice_env, attack_ms=40.0, release_ms=280.0, lookahead_ms=35.0)
    duck = np.clip(1.0 - np.clip(smooth_v / 0.06, 0.0, 1.0) * 0.79, 0.21, 1.0)

    bgm_L, bgm_R, sfx_L, sfx_R = synth_bgm(total_sec, cut_times, global_clicks)
    mix_L = vo_buf * 0.96 + bgm_L * duck * 0.60 + sfx_L
    mix_R = vo_buf * 0.96 + bgm_R * duck * 0.60 + sfx_R

    fi, fo = int(0.25 * SR), int(1.0 * SR)
    mix_L[:fi] *= np.linspace(0, 1, fi)
    mix_R[:fi] *= np.linspace(0, 1, fi)
    mix_L[-fo:] *= np.linspace(1, 0, fo)
    mix_R[-fo:] *= np.linspace(1, 0, fo)

    stereo = np.stack([mix_L, mix_R], axis=1)
    peak = float(np.max(np.abs(stereo)) + 1e-9)
    if peak > 0.92:
        stereo = stereo * (0.92 / peak)

    pcm16 = (np.clip(stereo, -1.0, 1.0) * 32767).astype(np.int16)
    with wave.open(raw_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm16.tobytes())

    # Broadcast loudness normalization (-14 LUFS, True Peak <= -1.0 dBTP)
    subprocess.check_call([
        FFMPEG, "-y", "-loglevel", "error", "-i", raw_wav,
        "-af", f"loudnorm=I={target_lufs}:TP=-1.0:LRA=9",
        "-ar", str(SR), "-ac", "2", out_wav
    ])
    os.remove(raw_wav)

    ass_header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Noto Sans SC,42,&H00F8FAFC,&H0038BDF8,&H0008101E,&HA0050912,1,0,0,0,100,100,1.4,0,3,11,0,2,110,110,36,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    with open(out_ass, "w", encoding="utf-8-sig") as f:
        f.write(ass_header)
        for cs, ce, txt in ass_events:
            f.write(f"Dialogue: 0,{fmt_ass_time(cs)},{fmt_ass_time(ce)},Default,,0,0,0,,{txt}\n")

    print(f"[AUDIO MASTER] {out_wav} ({total_sec:.2f}s, -14 LUFS, {len(global_clicks)} click cues)")
    print(f"[SUBTITLES]    {out_ass} ({len(ass_events)} SIL OFL Noto Sans SC lines)")

if __name__ == "__main__":
    base = sys.argv[1]
    xfade = float(sys.argv[2]) if len(sys.argv) > 2 else 0.30
    master_audio_and_subs(base, xfade)
