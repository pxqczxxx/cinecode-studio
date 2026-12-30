/**
 * CineCode Studio — parallel_tts.mjs
 * 并发调用 Gemini TTS API（默认 5 路并行 + 自动指数退避重试，零 PowerShell 依赖），
 * 自动使用 ffprobe 精确量测每段人声时长并生成「以声定画」timeline.json。
 *
 * 环境变量：GEMINI_API_KEY（必填，或通过 CINECODE_TTS_SCRIPT 指定自定义 TTS 脚本）
 * 用法：node engine/parallel_tts.mjs <manifest.json>
 */
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { findFFprobe } from "./env_paths.mjs";

const FFPROBE = findFFprobe();

function probeDuration(wavPath) {
  const out = execFileSync(FFPROBE, [
    "-v", "error", "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1", wavPath
  ], { encoding: "utf8" }).trim();
  return Math.round(parseFloat(out) * 1000) / 1000;
}

async function runOneTTS(text, style, voice, outWav) {
  const customScript = process.env.CINECODE_TTS_SCRIPT;
  if (customScript) {
    return new Promise((resolve, reject) => {
      const p = spawn(customScript, [text, style, voice, outWav], { stdio: ["ignore", "pipe", "pipe"] });
      let errLog = "";
      p.stderr.on("data", d => { errLog += d.toString(); });
      p.on("close", code => code === 0 ? resolve() : reject(new Error(`TTS exit ${code}: ${errLog.slice(0, 240)}`)));
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set (copy .env.example to .env and export it).");
  }

  const model = process.env.CINECODE_TTS_MODEL || "gemini-3.8-flash-tts";
  const url = `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(apiKey)}`;
  const body = {
    model,
    input: [{
      type: "user_input",
      content: [{
        type: "text",
        text: text.trim(),
        annotations: style ? [{ type: "speech_metadata", style }] : []
      }]
    }],
    response_format: { type: "audio", mime_type: "audio/wav", sample_rate: 24000 },
    generation_config: { speech_config: [{ voice }] }
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    throw new Error(`Gemini TTS HTTP ${res.status}: ${(await res.text()).slice(0, 240)}`);
  }
  const json = await res.json();
  const audioB64 = json?.outputs?.flatMap(o => o.content || [])?.find(c => c.type === "audio")?.data;
  if (!audioB64) {
    throw new Error("Gemini TTS response contained no audio payload.");
  }
  fs.writeFileSync(outWav, Buffer.from(audioB64, "base64"));
}

async function generateWithRetry(item, style, voice, outWav, maxTries = 3) {
  if (fs.existsSync(outWav) && fs.statSync(outWav).size > 4000) {
    return { skipped: true };
  }
  for (let attempt = 1; attempt <= maxTries; attempt++) {
    try {
      await runOneTTS(item.text, style, voice, outWav);
      return { skipped: false };
    } catch (e) {
      if (attempt === maxTries) throw e;
      await new Promise(r => setTimeout(r, attempt * 2000));
    }
  }
}

export async function runParallelTTS(config) {
  const {
    baseDir,
    lines,
    voice = "Charon",
    style = "Calm, articulate, confident narrator; crisp pronunciation, natural conversational pacing, clear emphasis on key concepts, zero exaggerated sales tone",
    concurrency = 5,
    padSec = 0.55
  } = config;

  const voDir = path.join(baseDir, "vo");
  fs.mkdirSync(voDir, { recursive: true });

  const t0 = performance.now();
  let cursor = 0;

  async function worker() {
    while (cursor < lines.length) {
      const idx = cursor++;
      const item = lines[idx];
      const wav = path.join(voDir, `${item.id}.wav`);
      const res = await generateWithRetry(item, style, voice, wav);
      const dur = probeDuration(wav);
      console.log(`  [${res.skipped ? "CACHE" : "TTS  "}] ${item.id}: ${dur.toFixed(3)}s`);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, lines.length) }, () => worker()));

  const timeline = lines.map(item => {
    const wav = path.join(voDir, `${item.id}.wav`);
    const voDur = probeDuration(wav);
    return {
      id: item.id,
      text: item.text,
      wav,
      voDur,
      sceneDur: Math.round((voDur + (item.padSec ?? padSec)) * 1000) / 1000
    };
  });

  const tlPath = path.join(baseDir, "timeline.json");
  fs.writeFileSync(tlPath, JSON.stringify(timeline, null, 2), "utf8");
  const totalSec = timeline.reduce((a, b) => a + b.sceneDur, 0);
  console.log(`[PARALLEL TTS] ${lines.length} clips ready in ${((performance.now() - t0) / 1000).toFixed(2)}s (total scenes ${totalSec.toFixed(2)}s)`);
  return timeline;
}

if (process.argv[1] && process.argv[1].endsWith("parallel_tts.mjs") && process.argv[2]) {
  const cfg = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  runParallelTTS(cfg).catch(e => { console.error(e); process.exit(1); });
}
