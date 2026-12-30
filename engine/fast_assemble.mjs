/**
 * CineCode Studio — fast_assemble.mjs
 * 多核高速封装 + 开源思源黑体 ASS 字幕烧录 + 一键 4x3 全章质检拼图 (qc_contact_sheet.jpg) + 响度/流信息质检
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { escapeAssFilterPath, findFFmpeg, findFFprobe, FONTS_DIR } from "./env_paths.mjs";

const FFMPEG = findFFmpeg();
const FFPROBE = findFFprobe();
const OFL_ASS_DIR = escapeAssFilterPath(path.join(FONTS_DIR, "ofl_ass"));

export function assembleWalkthrough({
  baseDir,
  outMp4,
  outCover,
  coverSceneIdx = 1,
  coverFrac = 0.56,
  xfade = 0.30,
  transitions = null,
  crf = "17",
  preset = "fast"
}) {
  const t0 = performance.now();
  const clipsDir = path.join(baseDir, "clips");
  const qcDir = path.join(baseDir, "qc");
  const audioWav = path.join(baseDir, "master_audio.wav");
  const subAss = path.join(baseDir, "subtitles.ass");
  const timeline = JSON.parse(fs.readFileSync(path.join(baseDir, "timeline.json"), "utf8"));
  fs.mkdirSync(qcDir, { recursive: true });

  const inputs = [];
  for (const sc of timeline) inputs.push("-i", path.join(clipsDir, `${sc.id}.mp4`));
  inputs.push("-i", audioWav);

  const trList = transitions || timeline.map((_, i) => (i === 3 || i === 6 ? "smoothleft" : "fade"));
  const filterParts = [];
  let accDur = timeline[0].sceneDur;
  let prev = "[0:v]";
  const sceneStarts = [0];

  for (let i = 1; i < timeline.length; i++) {
    const offset = +(accDur - xfade).toFixed(3);
    sceneStarts.push(offset);
    const next = i === timeline.length - 1 ? "[vcat]" : `[vx${i}]`;
    filterParts.push(`${prev}[${i}:v]xfade=transition=${trList[i] || "fade"}:duration=${xfade}:offset=${offset}${next}`);
    prev = next;
    accDur = +(offset + timeline[i].sceneDur).toFixed(3);
  }

  const assEsc = subAss.replace(/\\/g, "/").replace(":", "\\:");
  filterParts.push(`[vcat]ass='${assEsc}':fontsdir='${OFL_ASS_DIR}',format=yuv420p[vfinal]`);

  console.log(`[FAST ASSEMBLE] Encoding ${accDur.toFixed(2)}s 1920x1080 Master MP4 (libx264 -preset ${preset} -crf ${crf})...`);
  execFileSync(FFMPEG, [
    "-y", "-loglevel", "error",
    ...inputs,
    "-filter_complex", filterParts.join(";"),
    "-map", "[vfinal]",
    "-map", `${timeline.length}:a`,
    "-c:v", "libx264", "-profile:v", "high", "-level", "4.1", "-preset", preset, "-crf", crf, "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
    "-movflags", "+faststart",
    "-shortest",
    outMp4
  ], { stdio: "inherit" });

  // Cover frame
  const coverT = (sceneStarts[coverSceneIdx] + timeline[coverSceneIdx].sceneDur * coverFrac).toFixed(2);
  execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", coverT, "-i", outMp4, "-frames:v", "1", outCover], { stdio: "inherit" });

  // Extract 1 QC frame per chapter + build 1-shot 4x3 Contact Sheet JPG!
  const qcFrames = [];
  for (let i = 0; i < timeline.length; i++) {
    const frac = i === timeline.length - 1 ? 0.72 : (i === coverSceneIdx ? coverFrac : 0.58);
    const t = (sceneStarts[i] + timeline[i].sceneDur * frac).toFixed(2);
    const jpg = path.join(qcDir, `qc_${String(i + 1).padStart(2, "0")}_${timeline[i].id}.jpg`);
    execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", t, "-i", outMp4, "-frames:v", "1", jpg], { stdio: "inherit" });
    qcFrames.push(jpg);
  }

  // Stitch all chapter frames into a single 1920px-wide contact sheet for instant 1-image visual QC
  const sheetPath = path.join(qcDir, "qc_contact_sheet.jpg");
  const cols = 4;
  const rows = Math.ceil(qcFrames.length / cols);
  const sheetInputs = [];
  qcFrames.forEach(p => sheetInputs.push("-i", p));
  const scaledLabels = qcFrames.map((_, i) => `[${i}:v]scale=480:270[s${i}]`).join(";");
  const concatIn = qcFrames.map((_, i) => `[s${i}]`).join("");
  execFileSync(FFMPEG, [
    "-y", "-loglevel", "error",
    ...sheetInputs,
    "-filter_complex", `${scaledLabels};${concatIn}concat=n=${qcFrames.length}:v=1:a=0,tile=${cols}x${rows}:padding=6:margin=8:color=#070d1a[out]`,
    "-map", "[out]", "-frames:v", "1", "-q:v", "3", sheetPath
  ], { stdio: "inherit" });

  // Probe stream telemetry + EBU R128 loudness check
  const probe = execFileSync(FFPROBE, [
    "-v", "error", "-show_entries", "format=duration,size",
    "-show_entries", "stream=codec_name,width,height,r_frame_rate,sample_rate,channels",
    "-of", "compact", outMp4
  ], { encoding: "utf8" }).trim();

  const lufsLog = spawnSync(FFMPEG, [
    "-i", outMp4, "-af", "ebur128=peak=true", "-f", "null", "-"
  ], { encoding: "utf8" }).stderr || "";
  const sumBlock = lufsLog.includes("Summary:") ? lufsLog.slice(lufsLog.lastIndexOf("Summary:")) : lufsLog;
  const iMatch = sumBlock.match(/I:\s*([-\d.]+)\s*LUFS/);
  const tpMatch = sumBlock.match(/Peak:\s*([-\d.]+)\s*dBFS/);

  const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
  console.log(`\n[FAST ASSEMBLE DONE in ${elapsed}s] ${outMp4}`);
  console.log(probe);
  console.log(`[LOUDNESS QC] Integrated: ${iMatch ? iMatch[1] : "?"} LUFS | True Peak: ${tpMatch ? tpMatch[1] : "?"} dBFS | Contact Sheet: ${sheetPath}`);
  return { elapsed: +elapsed, sheetPath, probe };
}
