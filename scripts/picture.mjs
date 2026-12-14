import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "public");

function picture(match) {
  // Leave existing picture elements alone when the script is run again.
  if (match.startsWith("<picture")) return match;

  const src = match.match(/\bsrc="(\/images\/[^"?#]+\.(?:png|jpe?g|gif|webp))"/i)?.[1];
  if (!src) return match;

  const ext = path.extname(src);
  const base = src.slice(0, -ext.length);
  const diskBase = path.resolve(root, `.${decodeURIComponent(base)}`);
  if (!diskBase.startsWith(root + path.sep)) return match;

  const sources = [["jxl", "image/jxl"], ["avif", "image/avif"], ["webp", "image/webp"]];
  if (!sources.every(([suffix]) => fs.existsSync(`${diskBase}.${suffix}`))) return match;

  return `<picture>${sources.map(([suffix, type]) =>
    `<source srcset="${base}.${suffix}" type="${type}">`
  ).join("")}${match}</picture>`;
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
