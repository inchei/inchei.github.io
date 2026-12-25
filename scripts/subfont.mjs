import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fontRelevantCss, minifyCss, refreshSubsetStylesheet, tracedFontText } from "./font-text.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const root = path.resolve(process.argv[2] ?? path.join(repoRoot, "public"));
const concurrency = Math.max(1, Number(process.env.SUBFONT_CONCURRENCY ?? 4));
const runtimeText = "淺";
const MANIFEST_VERSION = 3;

const OPTIONS_KEY = `font-tracer-v7;formats=woff2;fallbacks=no;display=swap;fonts=external;logo=outside-subfont;text=${runtimeText}`;

const cacheDir = path.join(repoRoot, "cache", "subfont");
const cacheManifest = path.join(cacheDir, "manifest.json");
const sharedCss = ["style.css"];
const styleLinkPattern = /<link rel="stylesheet" href="(\/style(?:\.min)?(?:\.[a-f0-9]+)?\.css)">/;
const stylesheet = fs.readFileSync(path.join(repoRoot, "assets", "style.css"), "utf8");

function extractSealFontFace(css) {
  return (
    css.match(/@font-face\s*\{[^}]*\}/g)?.find((rule) =>
      /王汉宗印篆体繁/.test(rule),
    ) ?? ""
  );
}

function stripSealFontFace(css) {
  return css.replace(/@font-face\s*\{[^}]*\}/g, (rule) =>
    /王汉宗印篆体繁/.test(rule) ? "" : rule,
  );
}

const sealFontFaceRule = extractSealFontFace(stylesheet);
if (!sealFontFaceRule) {
  throw new Error('logo font @font-face ("王汉宗印篆体繁") not found');
}
const subfontStylesheet = stripSealFontFace(stylesheet);

function sha256(...parts) {
  const hash = crypto.createHash("sha256");
  for (const part of parts) {
    hash.update(part);
    hash.update("\0");
  }
  return hash.digest("hex");
}

function readBaseUrl() {
  const toml = fs.readFileSync(path.join(repoRoot, "hugo.toml"), "utf8");
  const match = toml.match(/^\s*baseURL\s*=\s*"([^"]+)"/m);
  if (!match) {
    throw new Error("baseURL not found in hugo.toml");
  }
  return match[1];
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

function inputHash() {
  const parts = [OPTIONS_KEY, fontRelevantCss(subfontStylesheet)];
  const file = path.join(repoRoot, "static", "fonts", "blog-rounded.woff2");
  if (fs.existsSync(file)) {
    parts.push(fs.readFileSync(file));
  }
  const subfontPackage = path.join(
    repoRoot,
    "node_modules",
    "@turntrout",
    "subfont",
    "package.json",
  );
  parts.push(JSON.parse(fs.readFileSync(subfontPackage, "utf8")).version);
  return sha256(...parts);
}

function pageHash(baseHash, html) {
  return sha256(
    baseHash,
    JSON.stringify(tracedFontText(html, subfontStylesheet)),
  );
}

function readManifest() {
  try {
    const manifest = JSON.parse(fs.readFileSync(cacheManifest, "utf8"));
    if (manifest.version !== MANIFEST_VERSION) {
      return { version: MANIFEST_VERSION, pages: {} };
    }
    return manifest;
  } catch {
    return { version: MANIFEST_VERSION, pages: {} };
  }
}

function externalizeFonts(css) {
  const fonts = new Map();
  const outputCss = css.replace(
    /url\((["']?)data:font\/woff2;base64,([^)"']+)\1\)/g,
    (_match, _quote, base64) => {
      const data = Buffer.from(base64, "base64");
      const file = `font-${sha256(data).slice(0, 16)}.woff2`;
      fonts.set(file, data);
      return `url("/subfont/${file}")`;
    },
  );
  return { css: outputCss, fonts };
}

function referencedFonts(css) {
  return [
    ...new Set(
      [...css.matchAll(/\/subfont\/(font-[a-f0-9]+\.woff2)/g)].map(
        (match) => match[1],
      ),
    ),
  ].sort();
}

function injectSubfontStylesheet(html, cssName) {
  const cssLink = `<link rel="stylesheet" href="/subfont/${cssName}">`;
  if (html.includes(cssLink)) return html;
  const styleLink = html.match(styleLinkPattern)?.[0];
  if (!styleLink) return html;
  return html.replace(styleLink, `${cssLink}${styleLink}`);
}

function stripSealFontFaceFromStylesheet(workDir) {
  const file = path.join(workDir, styleFileName);
  if (fs.existsSync(file)) {
    fs.writeFileSync(file, stripSealFontFace(fs.readFileSync(file, "utf8")));
  }
}

function printMissingGlyphWarnings(output) {
  const lines = output.split(/\r?\n/);
  const warning = [];
  let inWarning = false;
  for (const line of lines) {
    if (line.includes("Missing glyph fallback detected.")) {
      inWarning = true;
      warning.push(line);
    } else if (inWarning && /^\s{9,}/.test(line)) {
      warning.push(line);
    } else {
      inWarning = false;
    }
  }
  if (warning.length > 0) {
    console.warn(warning.join("\n"));
  }
}

function runSubfont(page, workDir) {
  const binary = path.join(repoRoot, "node_modules", ".bin", "subfont");
  const args = [
    page,
    "--root",
    workDir,
    "--canonical-root",
    readBaseUrl(),
    "--in-place",
    "--no-fallbacks",
    "--font-display",
    "swap",
    "--formats",
    "woff2",
    "--text",
    runtimeText,
    "--concurrency",
    "1",
  ];

  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { cwd: workDir });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        printMissingGlyphWarnings(output);
        resolve(output);
      } else {
        reject(new Error(`subfont exited with ${code}\n${output}`));
      }
    });
  });
}

const pagePaths = findPages(root);
if (pagePaths.length === 0) {
  throw new Error(`no pages with a stylesheet found under ${root}`);
}

const styleHref = fs
  .readFileSync(path.join(root, pagePaths[0]), "utf8")
  .match(styleLinkPattern)?.[1];
if (!styleHref) {
  throw new Error(`stylesheet link not found in ${pagePaths[0]}`);
}
const styleFileName = path.basename(styleHref);

const baseHash = inputHash();
const oldManifest = readManifest();
const newPages = {};
const todo = [];
const cached = [];

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "subfont-"));
const pristine = path.join(tempRoot, "pristine");
fs.cpSync(root, pristine, { recursive: true });
fs.rmSync(path.join(pristine, "subfont"), { recursive: true, force: true });
fs.mkdirSync(cacheDir, { recursive: true });
const subfontOut = path.join(root, "subfont");
fs.rmSync(subfontOut, { recursive: true, force: true });
fs.mkdirSync(subfontOut, { recursive: true });

for (const page of pagePaths) {
  const full = path.join(root, page);
  const html = fs.readFileSync(full, "utf8");
  const hash = pageHash(baseHash, html);
  const old = oldManifest.pages?.[page];
  const oldCssPath = old?.css && path.join(cacheDir, old.css);
  let oldCss = null;
  let oldFonts = null;
  if (
    old?.hash === hash &&
    /^fonts-[a-f0-9]+\.css$/.test(old.css) &&
    fs.existsSync(oldCssPath)
  ) {
    oldCss = fs.readFileSync(oldCssPath, "utf8");
    oldFonts = referencedFonts(oldCss);
    if (!oldFonts.every((file) => fs.existsSync(path.join(cacheDir, file)))) {
      oldFonts = null;
    }
  }
  if (oldFonts !== null) {
    newPages[page] = { ...old, fonts: oldFonts };
    cached.push(page);
    fs.copyFileSync(oldCssPath, path.join(subfontOut, old.css));
    for (const file of oldFonts) {
      fs.copyFileSync(
        path.join(cacheDir, file),
        path.join(subfontOut, file),
      );
    }
    const updatedHtml = injectSubfontStylesheet(html, old.css);
    if (updatedHtml !== html) {
      fs.writeFileSync(full, updatedHtml);
    }
  } else {
    todo.push({ page, hash });
  }
}

const stylesheetHash = sha256(stylesheet);
const rewrittenCss = new Set();
if (todo.length === 0 && oldManifest.stylesheetHash !== stylesheetHash) {
  const cachedCss = path.join(cacheDir, "style.css");
  const refreshed = fs.existsSync(cachedCss)
    ? refreshSubsetStylesheet(stylesheet, fs.readFileSync(cachedCss, "utf8"))
    : null;
  if (refreshed !== null) {
    const css = await minifyCss(`${sealFontFaceRule}\n${refreshed}`);
    fs.writeFileSync(cachedCss, css);
    fs.writeFileSync(path.join(root, styleFileName), css);
    rewrittenCss.add("style.css");
  } else {
    // Unknown font rewrite: let subfont regenerate the shared stylesheet.
    const page = cached.shift();
    todo.push({ page, hash: newPages[page].hash });
    delete newPages[page];
  }
}

let next = 0;
let done = 0;
let failed = false;

async function worker() {
  while (!failed && next < todo.length) {
    const { page, hash } = todo[next++];
    const workDir = fs.mkdtempSync(path.join(tempRoot, "page-"));
    const started = Date.now();
    try {
      fs.cpSync(pristine, workDir, { recursive: true });
      stripSealFontFaceFromStylesheet(workDir);
      await runSubfont(page, workDir);

      fs.copyFileSync(path.join(workDir, page), path.join(root, page));

      const pageSubfont = path.join(workDir, "subfont");
      const pageHtml = fs.readFileSync(path.join(root, page), "utf8");
      const match = pageHtml.match(
        /href="\/subfont\/(fonts-[a-f0-9]+\.css)"/,
      );
      const cssName = match?.[1] ?? null;
      const fontFiles = new Set();
      let css = null;
      if (cssName && fs.existsSync(pageSubfont)) {
        const source = path.join(pageSubfont, cssName);
        if (fs.existsSync(source)) {
          const rawCss = fs
            .readFileSync(source, "utf8")
            .replace(/;?unicode-range:[^}]*/g, "");
          const externalized = externalizeFonts(rawCss);
          css = externalized.css;
          fs.writeFileSync(path.join(subfontOut, cssName), css);
          fs.writeFileSync(path.join(cacheDir, cssName), css);
          for (const [file, data] of externalized.fonts) {
            fs.writeFileSync(path.join(subfontOut, file), data);
            fs.writeFileSync(path.join(cacheDir, file), data);
            fontFiles.add(file);
          }
        }
        for (const file of fs.readdirSync(pageSubfont)) {
          if (/\.woff2?$/.test(file)) {
            fs.copyFileSync(
              path.join(pageSubfont, file),
              path.join(subfontOut, file),
            );
            fs.copyFileSync(
              path.join(pageSubfont, file),
              path.join(cacheDir, file),
            );
            fontFiles.add(file);
          }
        }
      }

      if (cssName && css !== null) {
        const fonts = referencedFonts(css);
        for (const file of fonts) {
          if (fontFiles.has(file)) continue;
          const cachedFont = path.join(cacheDir, file);
          if (fs.existsSync(cachedFont)) {
            fs.copyFileSync(cachedFont, path.join(subfontOut, file));
            fontFiles.add(file);
          }
        }
        const missing = fonts.filter((file) => !fontFiles.has(file));
        if (missing.length > 0) {
          throw new Error(
            `subfont: ${cssName} references missing font files: ${missing.join(", ")}`,
          );
        }
        newPages[page] = { hash, css: cssName, fonts };
      } else if (cssName) {
        throw new Error(`subfont: generated stylesheet not found for ${page}`);
      }

      for (const file of fs.readdirSync(workDir)) {
        if (!file.endsWith(".css")) {
          continue;
        }
        const source = path.join(workDir, file);
        const original = path.join(pristine, file);
        if (!fs.existsSync(original)) {
          continue;
        }
        const contents = fs.readFileSync(source);
        if (contents.equals(fs.readFileSync(original))) {
          continue;
        }
        const cacheName = /^style(?:\.min)?(?:\.[a-f0-9]+)?\.css$/.test(file)
          ? "style.css"
          : file;
        const output =
          cacheName === "style.css"
            ? await minifyCss(`${sealFontFaceRule}\n${contents.toString()}`)
            : contents;
        fs.writeFileSync(path.join(root, file), output);
        fs.writeFileSync(path.join(cacheDir, cacheName), output);
        rewrittenCss.add(cacheName);
      }

      done += 1;
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.log(
        `[${done}/${todo.length}] ${page} (${seconds}s)` +
          (cached.length ? `, ${cached.length} cached` : ""),
      );
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  }
}

try {
  await Promise.all(
    Array.from({ length: Math.min(concurrency, todo.length) }, worker),
  );

  for (const file of sharedCss) {
    const cached = path.join(cacheDir, file);
    if (!rewrittenCss.has(file) && fs.existsSync(cached)) {
      fs.copyFileSync(cached, path.join(root, styleFileName));
    }
  }

  const keepCss = new Set(Object.values(newPages).map((entry) => entry.css));
  const keepFonts = new Set(
    Object.values(newPages).flatMap((entry) => entry.fonts ?? []),
  );
  for (const file of fs.readdirSync(cacheDir)) {
    if (file.startsWith("fonts-") && file.endsWith(".css") && !keepCss.has(file)) {
      fs.rmSync(path.join(cacheDir, file), { force: true });
    } else if (/\.woff2?$/.test(file) && !keepFonts.has(file)) {
      fs.rmSync(path.join(cacheDir, file), { force: true });
    }
  }

  const manifest = {
    version: MANIFEST_VERSION,
    stylesheetHash,
    pages: newPages,
  };
  const tempManifest = `${cacheManifest}.tmp`;
  fs.writeFileSync(tempManifest, `${JSON.stringify(manifest, null, 2)}\n`);
  fs.renameSync(tempManifest, cacheManifest);

  console.log(
    "subfont: %d pages (%d reused, %d regenerated), %d cached stylesheets",
    pagePaths.length,
    cached.length,
    done,
    Object.keys(newPages).length,
  );
} finally {
  fs.rmSync(tempRoot, { recursive: true, force: true });
}
