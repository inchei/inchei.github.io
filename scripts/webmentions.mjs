import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const api = "https://webmention.io/api/mentions.jf2";
const output = path.join(repoRoot, "data", "webmentions.json");

function readBaseUrl() {
  const toml = fs.readFileSync(path.join(repoRoot, "hugo.toml"), "utf8");
  const match = toml.match(/^\s*baseURL\s*=\s*"([^"]+)"/m);
  if (!match) {
    throw new Error("baseURL not found in hugo.toml");
  }
  return match[1];
}

function frontMatter(source) {
  const match = source.match(/^\+\+\+\r?\n([\s\S]*?)\r?\n\+\+\+/);
  return match ? match[1] : "";
}

function postPathname(file, source) {
  const front = frontMatter(source);
  const top = front.split(/^\s*\[/m, 1)[0];
  if (/^\s*draft\s*=\s*true\s*$/m.test(top)) return null;

  const url = top.match(/^\s*url\s*=\s*["']([^"']+)["']/m);
  if (url) return url[1];

  const slug = top.match(/^\s*slug\s*=\s*["']([^"']+)["']/m);
  return `/blog/${(slug ? slug[1] : file.replace(/\.md$/, "")).toLowerCase()}/`;
}

function collectTargets(baseUrl) {
  const base = new URL(baseUrl);
  const paths = new Map();
  const add = (pathname) => {
    let normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
    if (!normalized.endsWith("/")) normalized += "/";
    const url = new URL(normalized, base);
    paths.set(url.pathname, url.href);
  };

  const directory = path.join(repoRoot, "content", "blog");
  if (fs.existsSync(directory)) {
    for (const file of fs.readdirSync(directory).sort()) {
      if (!file.endsWith(".md")) continue;
      const source = fs.readFileSync(path.join(directory, file), "utf8");
      const pathname = postPathname(file, source);
      if (pathname) add(pathname);
    }
  }
  return paths;
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function request(url) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "iccci-blog-webmentions" },
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) ? retryAfter * 1000 : 500 * (attempt + 1);
        if (attempt < 2) await sleep(Math.min(wait, 5000));
        lastError = new Error(`HTTP ${response.status}: ${url}`);
        continue;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < 2) await sleep(500 * (attempt + 1));
    }
  }
  throw lastError;
}

async function fetchMentions(targets) {
  const urls = [...targets.values()];
  const mentions = [];
  for (let start = 0; start < urls.length; start += 50) {
    const chunk = urls.slice(start, start + 50);
    let page = 0;
    while (true) {
      const params = new URLSearchParams();
      for (const target of chunk) params.append("target[]", target);
      params.set("per-page", "1000");
      params.set("page", String(page));
      const data = await request(`${api}?${params}`);
      const children = Array.isArray(data.children) ? data.children : [];
      mentions.push(...children);
      const totalPages = Number(data.paging?.["total-pages"] ?? 0);
      page += 1;
      if (page >= totalPages || totalPages === 0 || page > 50) break;
    }
  }
  return mentions;
}

function safeUrl(value) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function decodeEntities(text) {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    if (entity.startsWith("#")) {
      const code = entity[1].toLowerCase() === "x"
        ? parseInt(entity.slice(2), 16)
        : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

function plainText(item) {
  const content = item.content;
  if (!content || typeof content !== "object") return "";
  if (typeof content.text === "string") return content.text;
  const raw = typeof content.html === "string"
    ? content.html
    : typeof content.value === "string"
      ? content.value
      : "";
  if (!raw) return "";
  const isHtml = typeof content.html === "string" ||
    /html/i.test(String(content["content-type"] ?? ""));
  if (!isHtml) return decodeEntities(raw);
  return decodeEntities(
    raw
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|blockquote|h[1-6])>/gi, "\n")
      .replace(/<[^>]*>/g, ""),
  );
}

function normalizeContent(text) {
  const trimmed = text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const characters = Array.from(trimmed);
  if (characters.length <= 800) return trimmed;
  return `${characters.slice(0, 800).join("").trimEnd()}…`;
}

function isoDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function timestamp(item) {
  const value = item.published || item["wm-received"] || "";
  const time = Date.parse(value);
  return Number.isNaN(time) ? 0 : time;
}

function normalizeAuthor(item) {
  const author = item.author && typeof item.author === "object" ? item.author : {};
  const source = safeUrl(item.url) || safeUrl(item["wm-source"]);
  let name = typeof author.name === "string" ? author.name.trim() : "";
  if (!name && source) {
    try {
      name = new URL(source).hostname;
    } catch {
      name = "";
    }
  }
  if (!name) name = "匿名";
  return {
    name,
    url: safeUrl(author.url),
    photo: safeUrl(author.photo),
    initial: Array.from(name)[0]?.toUpperCase() || "?",
  };
}

const propertyKeys = ["in-reply-to", "like-of", "repost-of", "bookmark-of", "mention-of", "rsvp"];

function propertyOf(item) {
  if (typeof item["wm-property"] === "string" && item["wm-property"]) {
    return item["wm-property"];
  }
  return propertyKeys.find((key) => item[key]) || "mention-of";
}

function normalizeMention(item, base) {
  const target = safeUrl(item["wm-target"]);
  if (!target) return null;
  let url;
  try {
    url = new URL(target);
  } catch {
    return null;
  }
  if (url.origin !== base.origin) return null;
  let pathname = url.pathname;
  if (!pathname.endsWith("/")) pathname += "/";
  return {
    pathname,
    mention: {
      id: item["wm-id"] ?? null,
      property: propertyOf(item),
      author: normalizeAuthor(item),
      source: safeUrl(item.url) || safeUrl(item["wm-source"]),
      date: isoDate(item.published || item["wm-received"]),
      content: normalizeContent(plainText(item)),
      name: typeof item.name === "string" ? normalizeContent(item.name) : "",
      rsvp: typeof item.rsvp === "string" ? item.rsvp : "",
      timestamp: timestamp(item),
    },
  };
}

function groupMentions(mentions, baseUrl) {
  const base = new URL(baseUrl);
  const seen = new Set();
  const grouped = {};
  for (const item of mentions) {
    if (!item || item["wm-private"] === true) continue;
    const normalized = normalizeMention(item, base);
    if (!normalized) continue;
    const { pathname, mention } = normalized;
    const key = mention.id != null
      ? `${mention.id}:${pathname}`
      : `${mention.source}:${pathname}:${mention.property}`;
    if (seen.has(key)) continue;
    seen.add(key);
    (grouped[pathname] ??= []).push(mention);
  }
  for (const list of Object.values(grouped)) {
    list.sort((a, b) => b.timestamp - a.timestamp || (b.id ?? 0) - (a.id ?? 0));
    for (const mention of list) delete mention.timestamp;
  }
  return grouped;
}

function writeManifest(data) {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const temporary = `${output}.tmp.${process.pid}`;
  try {
    fs.writeFileSync(temporary, `${JSON.stringify(data, null, 2)}\n`);
    fs.renameSync(temporary, output);
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
  }
}

const baseUrl = readBaseUrl();
const targets = collectTargets(baseUrl);
try {
  const mentions = await fetchMentions(targets);
  const grouped = groupMentions(mentions, baseUrl);
  writeManifest(grouped);
  console.log(
    `webmentions: ${mentions.length} mentions on ${Object.keys(grouped).length} pages`,
  );
} catch (error) {
  if (!fs.existsSync(output)) writeManifest({});
  console.warn(`webmentions: fetch failed, keeping existing data: ${error.message}`);
}
