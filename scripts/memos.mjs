import fs from "node:fs";
import path from "node:path";

const site = "https://memos.iccci.cc.cd";
const endpoint = `${site}/api/memos?pageSize=100&filter=tag%20in%20%5B%22%E5%9B%BE%22%5D`;
const directory = path.resolve("assets/images/memos");
const manifest = path.resolve("data/memos.json");
const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp" };

async function download(url, output) {
  if (fs.existsSync(output) && fs.statSync(output).size > 0) return;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  const temporary = `${output}.tmp.${process.pid}`;
  try {
    fs.writeFileSync(temporary, Buffer.from(await response.arrayBuffer()));
    fs.renameSync(temporary, output);
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
  }
}

const items = [];
let url = endpoint;
do {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  const data = await response.json();
  for (const memo of data.memos ?? []) {
    for (const attachment of memo.attachments ?? []) {
      const ext = extensions[attachment.type];
      if (!ext) continue;
      const id = attachment.name?.match(/^attachments\/([\w-]+)$/)?.[1];
      if (!id) throw new Error(`Unexpected attachment name: ${attachment.name}`);
      const name = `${id}.${ext}`;
      const image = `/images/memos/${name}`;
      fs.mkdirSync(directory, { recursive: true });
      await download(`${site}/file/${attachment.name}/${encodeURIComponent(attachment.filename)}`, path.join(directory, name));
      items.push({ memo: memo.name, image });
    }
  }
  url = data.nextPageToken ? `${endpoint}&pageToken=${encodeURIComponent(data.nextPageToken)}` : null;
} while (url);

fs.mkdirSync(path.dirname(manifest), { recursive: true });
fs.writeFileSync(manifest, `${JSON.stringify(items, null, 2)}\n`);
console.log(`memos: ${items.length} images`);
