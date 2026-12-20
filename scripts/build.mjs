import { spawnSync } from "node:child_process";

const args = process.argv.slice(2).filter((arg) => arg !== "--");
if (args.length > 0) {
  throw new Error(`Unknown build option: ${args[0]}`);
}

const steps = [
  ["hugo", ["--noBuildLock"]],
  ["node", ["scripts/wordjoin.mjs"]],
  ["node", ["scripts/subfont.mjs"]],
];

for (const [command, args] of steps) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
