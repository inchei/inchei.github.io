import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "public");
const dimensions = new Map();

function imageSize(file) {
  if (dimensions.has(file)) return dimensions.get(file);
  const result = spawnSync("ffprobe", [
    "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", file,
  ], { encoding: "utf8" });
  if (result.error || result.status !== 0) {
    throw new Error(`ffprobe ${file} failed: ${result.error?.message ?? result.stderr}`);
  }
  const { width, height } = JSON.parse(result.stdout).streams?.[0] ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error(`invalid dimensions for ${file}`);
  }
  dimensions.set(file, { width, height });
  return { width, height };
}

function picture(match) {
  // Leave existing picture elements alone when the script is run again.
  if (match.startsWith("<picture")) return match;

  const src = match.match(/\bsrc="(\/images\/[^"?#]+\.(?:png|jpe?g|gif|webp))"/i)?.[1];
  if (!src) return match;

  const ext = path.extname(src);
  const base = src.slice(0, -ext.length);
  const diskBase = path.resolve(root, `.${decodeURIComponent(base)}`);
  if (!diskBase.startsWith(root + path.sep)) return match;
  const original = path.resolve(root, `.${decodeURIComponent(src)}`);
  if (!fs.existsSync(original)) return match;

  const sources = [["jxl", "image/jxl"], ["avif", "image/avif"], ["webp", "image/webp"]];
  if (!sources.every(([suffix]) => fs.existsSync(`${diskBase}.${suffix}`))) return match;

  const { width, height } = imageSize(original);
  const ratio = `aspect-ratio: ${width} / ${height}`;
  let img = match;
  if (!/\baspect-ratio\s*:/i.test(img)) {
    if (/\bstyle="[^"]*"/i.test(img)) {
      img = img.replace(/\bstyle="([^"]*)"/i, (_, style) =>
        `style="${style.trimEnd()}${style.trimEnd().endsWith(";") || !style.trim() ? "" : ";"} ${ratio};"`);
    } else {
      img = img.replace(/\s*\/?>$/, (end) => ` style="${ratio}"${end}`);
    }
  }
  img = img.replace(/\s*\/?>$/, (end) =>
    `${/\bwidth\s*=/i.test(img) ? "" : ` width="${width}"`}${/\bheight\s*=/i.test(img) ? "" : ` height="${height}"`}${end}`);
  return `<picture>${sources.map(([suffix, type]) =>
    `<source srcset="${base}.${suffix}" type="${type}">`
  ).join("")}${img}</picture>`;
}

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      const html = fs.readFileSync(full, "utf8");
      const updated = html.replace(/<picture\b[^>]*>[\s\S]*?<\/picture>|<img\b[^>]*>/g, picture);
      if (updated !== html) fs.writeFileSync(full, updated);
    }
  }
}

walk(root);
