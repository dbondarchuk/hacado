import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const profile = JSON.parse(
  fs.readFileSync(
    path.join(root, "apps/avo-worker/seccomp_profile.json"),
    "utf8",
  ),
);
const composePath = path.join(root, "docker-compose.prod.yaml");
const source = fs.readFileSync(composePath, "utf8");
const newline = source.includes("\r\n") ? "\r\n" : "\n";
const block =
  /(^        # BEGIN AVO_SECCOMP_PROFILE[^\r\n]*\r?\n)[\s\S]*?(^        # END AVO_SECCOMP_PROFILE)/m;

if (!block.test(source))
  throw new Error("Production seccomp profile markers are missing");

const updated = source.replace(
  block,
  (_, begin, end) =>
    `${begin}        content: |-${newline}          ${JSON.stringify(profile)}${newline}${end}`,
);

if (process.argv.includes("--check")) {
  if (updated !== source)
    throw new Error(
      "Run yarn sync:avo-seccomp-profile to update the production profile",
    );
} else if (updated !== source) {
  fs.writeFileSync(composePath, updated);
  console.log("Updated the Coolify-managed Avo worker seccomp profile.");
}
