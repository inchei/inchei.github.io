import { spawnSync } from "node:child_process";
import fs from "node:fs";

const args = process.argv.slice(2).filter((arg) => arg !== "--");
const options = new Set(["--skip-memos", "--skip-webmentions"]);
const unknown = args.find((arg) => !options.has(arg));
if (unknown) {
  throw new Error(`Unknown build option: ${unknown}`);
}

const skipMemos = args.includes("--skip-memos");
const skipWebmentions = args.includes("--skip-webmentions");
if (skipMemos && !fs.existsSync("data/memos.json")) {
  throw new Error("--skip-memos requires an existing data/memos.json");
}

const steps = [
  ...(!skipMemos ? [["node", ["scripts/memos.mjs"]]] : []),
  ...(!skipWebmentions ? [["node", ["scripts/webmentions.mjs"]]] : []),
  ["hugo", ["--noBuildLock"]],
  ["node", ["scripts/wordjoin.mjs"]],
  ["node", ["scripts/subfont.mjs"]],
];

for (const [command, args] of steps) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
