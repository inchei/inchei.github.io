import { spawnSync } from "node:child_process";
import fs from "node:fs";

const args = process.argv.slice(2).filter((arg) => arg !== "--");
if (args.some((arg) => arg !== "--skip-memos")) {
  throw new Error(`Unknown build option: ${args.find((arg) => arg !== "--skip-memos")}`);
}

const skipMemos = args.includes("--skip-memos");
if (skipMemos && !fs.existsSync("static/memos.json")) {
  throw new Error("--skip-memos requires an existing static/memos.json");
}

const steps = [
  ...(!skipMemos ? [["node", ["scripts/memos.mjs"]]] : []),
  ["node", ["scripts/images.mjs"]],
  ["zola", ["build"]],
  ["node", ["scripts/wordjoin.cjs"]],
  ["node", ["scripts/picture.mjs"]],
  ["node", ["scripts/subfont.mjs"]],
];

for (const [command, args] of steps) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
