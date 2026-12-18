/**
 * Wrapper so `node generate.mjs` works without remembering tsx flags.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const result = spawnSync(
  process.execPath,
  ["--import", "tsx", path.join(dir, "generate.ts")],
  { stdio: "inherit", cwd: dir },
);
if (result.error) console.error(result.error);
process.exit(result.status ?? 1);
