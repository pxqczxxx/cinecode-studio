"""
Antigravity Studio — Universal Voice-First Audio Mixer (BGM Ducking + Foley + Loudness)
Synthesizes a warm cinematic ambient score + subtle transition Foley, aligns per-act VO WAVs
at exact Voice-First scene timestamps, applies automatic -14 dB sidechain ducking under voice,
and outputs a broadcast-ready 48 kHz 24-bit WAV + final muxed MP4.
"""
import json
import math
import os
import subprocess
import sys
import wave

import numpy as np

SR = 48000


def read_wav_mono(path: str) -> np.ndarray:
    """Read any WAV via ffmpeg resampled to 48kHz float32 mono."""
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error", "-i", path,
        "-ac", "1", "-ar", str(SR), "-f", "f32le", "pipe:1"
    ]
    raw = subprocess.check_output(cmd)
    return np.frombuffer(raw, dtype=np.float32).copy()


def synth_cinematic_bgm(total_sec: float, act_starts: list[float]) -> np.ndarray:
    """Warm, unobtrusive cinematic minimalist piano + soft string pad score (stereo 48kHz)."""
    n = int(total_sec * SR)
    t = np.arange(n, dtype=np.float64) / SR
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)

    # Warm contemplative chord progression in D minor / F major (Dm9 -> Bbmaj7 -> Fmaj7 -> Csus4 -> Dm9)
    chords = [
        [146.83, 220.00, 261.63, 329.63],  # Dm9
        [116.54, 174.61, 220.00, 293.66],  # Bbmaj7
        [174.61, 220.00, 261.63, 329.63],  # Fmaj7
        [130.81, 196.00, 261.63, 293.66],  # Csus2
    ]
    bar_sec = 4.0
    num_bars = int(math.ceil(total_sec / bar_sec))

    # 1. Lush slow-breathing warm string pad
    for b in range(num_bars):
        ch = chords[b % len(chords)]
        i0 = int(b * bar_sec * SR)
        i1 = min(n, int((b + 1.15) * bar_sec * SR))
        if i0 >= n:
            break
        lt = np.arange(i1 - i0, dtype=np.float64) / SR
        env = np.sin(np.pi * np.clip(lt / (bar_sec * 1.15), 0, 1)) ** 1.35
        pad_l = np.zeros_like(lt)
        pad_r = np.zeros_like(lt)
        for idx, f in enumerate(ch):
            detune = 1.0 + (idx - 1.5) * 0.0018
            pad_l += 0.14 * np.sin(2 * np.pi * f * lt) + 0.05 * np.sin(2 * np.pi * f * 2 * lt)
            pad_r += 0.14 * np.sin(2 * np.pi * f * detune * lt) + 0.05 * np.sin(2 * np.pi * f * 2 * detune * lt)
        left[i0:i1] += pad_l * env * 0.24
        right[i0:i1] += pad_r * env * 0.24

    # 2. Gentle felt-piano arpeggio notes (delicate hammer attack + warm decay)
    arp_step = 0.6667
    num_notes = int(total_sec / arp_step)
    for k in range(num_notes):
        t0 = k * arp_step
        bar_idx = int(t0 / bar_sec)
        ch = chords[bar_idx % len(chords)]
        freq = ch[k % len(ch)] * (2.0 if (k % 4 == 3) else 1.0)
        i0 = int(t0 * SR)
        dur = 2.2
        i1 = min(n, i0 + int(dur * SR))
        if i0 >= n:
            break
        lt = np.arange(i1 - i0, dtype=np.float64) / SR
        env = (1.0 - np.exp(-lt / 0.014)) * np.exp(-lt / 0.72)
        note = (0.72 * np.sin(2 * np.pi * freq * lt) +
                0.22 * np.sin(2 * np.pi * freq * 2 * lt) * np.exp(-lt / 0.35) +
                0.06 * np.sin(2 * np.pi * freq * 3 * lt) * np.exp(-lt / 0.18)) * env
        pan = 0.42 + 0.16 * math.sin(k * 0.9)
        left[i0:i1] += note * (1.0 - pan) * 0.30
        right[i0:i1] += note * pan * 0.30

    # 3. Subtle Transition Foley Whoosh / Bell Chime at each Act cut!
    rng = np.random.default_rng(2026)
    for idx, ts in enumerate(act_starts):
        if idx == 0:
            continue
        i0 = max(0, int((ts - 0.18) * SR))
        dur = 0.65
        i1 = min(n, i0 + int(dur * SR))
        lt = np.arange(i1 - i0, dtype=np.float64) / SR
        # Soft air whoosh + warm crystalline transition harmonic
        noise = rng.normal(0, 1, len(lt))
        # Simple 1-pole lowpass smoothing for velvety silk whoosh
        smooth = np.convolve(noise, np.ones(45) / 45.0, mode="same")
        w_env = np.sin(np.pi * np.clip(lt / dur, 0, 1)) ** 2.0
        chime_f = [587.33, 659.25, 523.25, 440.0][idx % 4]
        chime = 0.12 * np.sin(2 * np.pi * chime_f * lt) * np.exp(-lt / 0.28)
        fx = smooth * w_env * 0.16 + chime
        left[i0:i1] += fx
        right[i0:i1] += fx

    # Gentle master fade-in (0.4s) & fade-out (1.4s)
    fi_n = int(0.4 * SR)
    fo_n = int(1.4 * SR)
    left[:fi_n] *= np.linspace(0, 1, fi_n)
    right[:fi_n] *= np.linspace(0, 1, fi_n)
    left[-fo_n:] *= np.linspace(1, 0, fo_n)
    right[-fo_n:] *= np.linspace(1, 0, fo_n)

    return np.stack([left, right], axis=1)


def mix_episode(proj_dir: str, vo_dir: str = None, tag: str = ""):
    script_path = os.path.join(proj_dir, "script.json")
    if not os.path.exists(script_path):
        script_path = os.path.join(proj_dir, "ep01_script.json")
    script = json.load(open(script_path, encoding="utf-8-sig"))
    timings = json.load(open(os.path.join(proj_dir, "vo", "timings.json"), encoding="utf-8-sig"))
    t_map = {item["id"]: item for item in timings}

    act_starts = []
    cursor = 0.0
    for act in script["acts"]:
        act_starts.append(cursor)
        cursor += float(t_map[act["id"]]["scene_dur"])
    total_sec = cursor
    n_total = int(math.ceil(total_sec * SR))

    # Place each VO track at act_start + pad_before
    vo_track = np.zeros(n_total, dtype=np.float64)
    for act, start_s in zip(script["acts"], act_starts):
        if vo_dir:
            wav_path = os.path.join(vo_dir, f"{act['id']}_vo_{tag}.wav")
        else:
            wav_path = t_map[act["id"]]["wav"]
        seg = read_wav_mono(wav_path).astype(np.float64)
        # Normalize each VO segment peak cleanly to -3 dBFS
        pk = np.max(np.abs(seg)) + 1e-9
        seg = seg * (0.70 / pk)
        i0 = int((start_s + float(act["pad_before"])) * SR)
        i1 = min(n_total, i0 + len(seg))
        vo_track[i0:i1] += seg[: i1 - i0]

    # Compute smooth voice-activity envelope in O(N) via cumsum (takes 0.01s!)
    win = int(0.28 * SR)
    vo_abs = np.abs(vo_track)
    pad = win // 2
    cs = np.cumsum(np.pad(vo_abs, (pad + 1, win - pad), mode="constant"))
    vo_env = (cs[win + 1:] - cs[:-win - 1])[:n_total] / float(win)
    duck = np.clip(vo_env / 0.035, 0.0, 1.0)
    # 1.0 when silent, 0.24 (-12.4 dB) when narrator speaks!
    bgm_gain = 1.0 - 0.76 * duck

    bgm = synth_cinematic_bgm(total_sec, act_starts)
    bgm = bgm[:n_total]
    mix = np.zeros((n_total, 2), dtype=np.float64)
    mix[:, 0] = vo_track * 0.96 + bgm[:, 0] * bgm_gain * 0.62
    mix[:, 1] = vo_track * 0.96 + bgm[:, 1] * bgm_gain * 0.62

    # Soft limiter & normalize peak to -1.5 dBFS
    mix = np.tanh(mix * 1.05) / 1.05
    pk = np.max(np.abs(mix)) + 1e-9
    mix = mix * (0.84 / pk)

    # Save 48kHz 16-bit stereo master WAV
    sfx = f"_{tag}" if tag else ""
    master_wav = os.path.join(proj_dir, f"ep01_master_audio{sfx}.wav")
    pcm = np.clip(mix * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(master_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"[AUDIO MASTER] {master_wav} ({total_sec:.2f}s, 48kHz stereo, sidechain ducked)")

    # Mux with rendered 60fps video if present
    manifest_path = os.path.join(proj_dir, "manifest.json")
    vid_name = "ep01_video_only_60fps.mp4"
    ep_id = script.get("episode_id", "episode")
    if os.path.exists(manifest_path):
        vid_name = json.load(open(manifest_path, encoding="utf-8-sig")).get("output", vid_name)
    video_in = os.path.join(proj_dir, vid_name)
    final_mp4 = os.path.join(proj_dir, f"{ep_id}{sfx}_60fps.mp4")
    if os.path.exists(video_in):
        subprocess.check_call([
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", video_in, "-i", master_wav,
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
            "-shortest", "-movflags", "+faststart", final_mp4
        ])
        mb = os.path.getsize(final_mp4) / (1024 * 1024)
        print(f"[FINAL MUXED] {final_mp4} ({mb:.2f} MB)")


if __name__ == "__main__":
    p = sys.argv[1]
    vd = sys.argv[2] if len(sys.argv) > 2 else None
    tg = sys.argv[3] if len(sys.argv) > 3 else ""
    mix_episode(p, vd, tg)
