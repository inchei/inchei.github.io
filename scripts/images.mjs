import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "static/images");
const originals = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp"]);
let generated = 0;

function run(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed:\n${result.error?.message ?? result.stderr}`);
  }
}

function make(source, suffix, command, args) {
  const output = source.slice(0, -path.extname(source).length) + suffix;
  if (fs.existsSync(output) && fs.statSync(output).mtimeMs >= fs.statSync(source).mtimeMs) return;
  // Encode to a temporary file, then publish only a complete image.
  const temp = `${output}.tmp.${process.pid}${suffix}`;
  try {
    run(command, args(source, temp));
    fs.renameSync(temp, output);
    generated++;
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}

function animatedAvif(source) {
  const output = source.slice(0, -path.extname(source).length) + ".avif";
  if (fs.existsSync(output) && fs.statSync(output).mtimeMs >= fs.statSync(source).mtimeMs) return;
  const probe = spawnSync("ffprobe", [
    "-v", "error", "-select_streams", "v:0", "-show_entries",
    "frame=best_effort_timestamp_time,duration_time", "-of", "json", source,
  ], { encoding: "utf8" });
  if (probe.error || probe.status !== 0) throw new Error(`ffprobe failed for ${source}: ${probe.error?.message ?? probe.stderr}`);
  const frames = JSON.parse(probe.stdout).frames;
  if (!frames?.length || frames.some(frame => !Number.isFinite(Number(frame.duration_time)) || Number(frame.duration_time) <= 0)) {
    throw new Error(`GIF frame durations unavailable: ${source}`);
  }
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "blog-gif-"));
  const temp = `${output}.tmp.${process.pid}.avif`;
  try {
    run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", source,
      "-fps_mode", "passthrough", path.join(directory, "%06d.png")]);
    const files = fs.readdirSync(directory).sort().map(file => path.join(directory, file));
    if (files.length !== frames.length) throw new Error(`GIF frame count changed: ${source}`);
    const args = ["-j", "4", "-s", "8", "-q", "70", "--qalpha", "100", "--timescale", "100"];
    for (let i = 0; i < files.length; i++) {
      args.push("--duration", String(Math.max(1, Math.round(Number(frames[i].duration_time) * 100))), files[i]);
    }
    run("avifenc", [...args, temp]);
    fs.renameSync(temp, output);
    generated++;
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}

function walk(directory) {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const stems = new Map();
  for (const entry of entries) {
    if (!entry.isFile() || !originals.has(path.extname(entry.name).toLowerCase())) continue;
    const stem = entry.name.slice(0, -path.extname(entry.name).length);
    const ext = path.extname(entry.name).toLowerCase();
    if (ext === ".webp") continue;
    if (stems.has(stem)) throw new Error(`multiple originals for ${path.join(directory, stem)}`);
    stems.set(stem, ext);
  }
  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(file);
    } else if (entry.isFile() && originals.has(path.extname(file).toLowerCase())) {
      const gif = path.extname(file).toLowerCase() === ".gif";
      const webp = path.extname(file).toLowerCase() === ".webp";
      if (webp && stems.has(entry.name.slice(0, -5))) continue;
      const base = file.slice(0, -path.extname(file).length);
      const needsWebpConversion = webp && [".jxl", ".avif"].some(ext =>
        !fs.existsSync(base + ext) || fs.statSync(base + ext).mtimeMs < fs.statSync(file).mtimeMs);
      // A WebP original is the WebP rung; decode it only if another format needs regeneration.
      const converted = needsWebpConversion ? fs.mkdtempSync(path.join(os.tmpdir(), "blog-webp-")) : null;
      const input = converted ? path.join(converted, "source.png") : file;
      try {
        if (converted) run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", file, "-frames:v", "1", input]);
        make(file, ".jxl", "cjxl", (_, output) => [input, output, "--lossless_jpeg=0", "-d", "1", "-e", "7"]);
        // avifenc writes a separate alpha auxiliary item for transparent images.
        if (gif) animatedAvif(file);
        else make(file, ".avif", "avifenc", (_, output) =>
          ["-j", "4", "-s", "8", "-q", "70", "--qalpha", "100", input, output]);
        if (!webp) make(file, ".webp", "ffmpeg", (input, output) => [
          "-hide_banner", "-loglevel", "error", "-y", "-i", input,
          "-an", "-c:v", gif ? "libwebp_anim" : "libwebp",
          ...(gif ? ["-loop", "0", "-q:v", "82"] : ["-quality", "82", "-compression_level", "6"]),
          "-f", "webp", output,
        ]);
      } finally {
        if (converted) fs.rmSync(converted, { recursive: true, force: true });
      }
    }
  }
}

if (fs.existsSync(root)) walk(root);
console.log(`images: ${generated} variants generated`);
