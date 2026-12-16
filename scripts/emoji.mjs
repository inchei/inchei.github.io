import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const root = path.resolve(process.argv[2] ?? path.join(repoRoot, "public"));
const assetDir = path.join(repoRoot, "scripts", "emoji");
const emojiPattern = /\p{Emoji_Presentation}/u;
const linkPattern = /<link rel="stylesheet" href="\/emoji-[a-f0-9]+\.css">/g;
const styleLinkPattern = /<link rel="stylesheet" href="\/style(?:\.min)?(?:\.[a-f0-9]+)?\.css">/;

function sha256(...parts) {
  const hash = crypto.createHash("sha256");
  for (const part of parts) {
    hash.update(part);
    hash.update("\0");
  }
  return hash.digest("hex");
}

function findPages(directory) {
  const pages = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      pages.push(...findPages(full));
    } else if (
      entry.isFile() &&
      entry.name.endsWith(".html") &&
      styleLinkPattern.test(fs.readFileSync(full, "utf8"))
    ) {
      pages.push(path.relative(root, full));
    }
  }
  return pages.sort();
}

function removeGenerated() {
  for (const dir of [root, path.join(root, "fonts")]) {
    if (!fs.existsSync(dir)) {
      continue;
    }
    for (const file of fs.readdirSync(dir)) {
      if (/^emoji-[a-f0-9]+\.(?:css|woff2)$/.test(file)) {
        fs.rmSync(path.join(dir, file), { force: true });
      }
    }
  }
}

if (!fs.existsSync(root)) {
  throw new Error(`output directory not found: ${root}`);
}

const pages = findPages(root);
const emojiPages = new Set(
  pages.filter((page) =>
    emojiPattern.test(fs.readFileSync(path.join(root, page), "utf8")),
  ),
);

removeGenerated();

let href = null;
if (emojiPages.size > 0) {
  const font = fs.readFileSync(path.join(assetDir, "emoji.woff2"));
  const fontName = `emoji-${sha256(font).slice(0, 10)}.woff2`;
  fs.mkdirSync(path.join(root, "fonts"), { recursive: true });
  fs.writeFileSync(path.join(root, "fonts", fontName), font);

  const css = fs
    .readFileSync(path.join(assetDir, "emoji.css"), "utf8")
    .replace(/url\("fonts\/emoji[^"]*\.woff2"\)/, `url("fonts/${fontName}")`);
  const cssName = `emoji-${sha256(css).slice(0, 10)}.css`;
  fs.writeFileSync(path.join(root, cssName), css);

  href = `/${cssName}`;
}

let changed = 0;
for (const page of pages) {
  const full = path.join(root, page);
  const html = fs.readFileSync(full, "utf8");
  const link =
    href && emojiPages.has(page)
      ? `<link rel="stylesheet" href="${href}">`
      : "";
  const next = html
    .replace(linkPattern, "")
    .replace(styleLinkPattern, (styleLink) => `${link}${styleLink}`);
  if (next !== html) {
    fs.writeFileSync(full, next);
    changed += 1;
  }
}

console.log(
  "emoji: %d pages, %d with emoji, %d updated%s",
  pages.length,
  emojiPages.size,
  changed,
  href ? ` (${href})` : "",
);
