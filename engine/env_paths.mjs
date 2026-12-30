/**
 * Cross-platform path & binary discovery helpers for CineCode Studio Node engines.
 *
 * Environment variable overrides:
 *   CINECODE_FFMPEG, CINECODE_FFPROBE, CINECODE_CHROME, CINECODE_FONTS_DIR
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STUDIO_ROOT = path.resolve(__dirname, "..");
export const FONTS_DIR = path.resolve(
  process.env.CINECODE_FONTS_DIR || path.join(STUDIO_ROOT, "assets", "fonts")
);

function which(cmd) {
  try {
    const tool = process.platform === "win32" ? "where" : "which";
    const out = execFileSync(tool, [cmd], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const first = out.split(/\r?\n/).find(Boolean);
    return first ? first.trim() : null;
  } catch {
    return null;
  }
}

export function findFFmpeg() {
  return process.env.CINECODE_FFMPEG || which("ffmpeg") || "ffmpeg";
}

export function findFFprobe() {
  return process.env.CINECODE_FFPROBE || which("ffprobe") || "ffprobe";
}

export function findChrome() {
  if (process.env.CINECODE_CHROME && fs.existsSync(process.env.CINECODE_CHROME)) {
    return process.env.CINECODE_CHROME;
  }
  for (const cmd of ["google-chrome", "chromium", "chromium-browser", "chrome", "msedge"]) {
    const found = which(cmd);
    if (found) return found;
  }
  const candidates =
    process.platform === "win32"
      ? [
          path.join(process.env.ProgramFiles || "C:\\Program Files", "Google", "Chrome", "Application", "chrome.exe"),
          path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Google", "Chrome", "Application", "chrome.exe"),
          path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Microsoft", "Edge", "Application", "msedge.exe"),
        ]
      : process.platform === "darwin"
        ? [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
          ]
        : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  return candidates.find(p => fs.existsSync(p)) || null;
}

export function escapeAssFilterPath(dirPath) {
  return dirPath.replace(/\\/g, "/").replace(/^([A-Za-z]):/, "$1\\:");
}
