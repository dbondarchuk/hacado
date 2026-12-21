import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const docs = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sharedSchema = resolve(
  docs,
  "../packages/types/src/customers/customer.ts",
);

const output = resolve(docs, "public/openapi/admin/schema.json");

if (existsSync(sharedSchema)) {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", resolve(docs, "scripts/generate-admin-openapi.ts")],
    { cwd: docs, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  const apps = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      resolve(docs, "scripts/generate-app-actions-openapi.ts"),
    ],
    { cwd: docs, stdio: "inherit" },
  );
  if (apps.error) throw apps.error;
  if (apps.status !== 0) process.exit(apps.status ?? 1);
  const blog = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      resolve(docs, "scripts/generate-app-actions-openapi.ts"),
      "blog",
    ],
    { cwd: docs, stdio: "inherit" },
  );
  if (blog.error) throw blog.error;
  if (blog.status !== 0) process.exit(blog.status ?? 1);
  const waitlist = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      resolve(docs, "scripts/generate-app-actions-openapi.ts"),
      "waitlist",
    ],
    { cwd: docs, stdio: "inherit" },
  );
  if (waitlist.error) throw waitlist.error;
  if (waitlist.status !== 0) process.exit(waitlist.status ?? 1);
  const giftCardStudio = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      resolve(docs, "scripts/generate-app-actions-openapi.ts"),
      "gift-card-studio",
    ],
    { cwd: docs, stdio: "inherit" },
  );
  if (giftCardStudio.error) throw giftCardStudio.error;
  if (giftCardStudio.status !== 0) process.exit(giftCardStudio.status ?? 1);
  for (const app of ["busy-events", "weekly-schedule"]) {
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        "tsx",
        resolve(docs, "scripts/generate-app-actions-openapi.ts"),
        app,
      ],
      { cwd: docs, stdio: "inherit" },
    );
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
  const configs = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      resolve(docs, "scripts/generate-app-config-openapi.ts"),
    ],
    { cwd: docs, stdio: "inherit" },
  );
  if (configs.error) throw configs.error;
  if (configs.status !== 0) process.exit(configs.status ?? 1);
} else {
  // A standalone docs build can use schemas generated in the monorepo first.
  if (!existsSync(output)) {
    throw new Error(
      "Generated admin OpenAPI schema is missing. Run the docs prebuild with monorepo sources before building standalone docs.",
    );
  }

  const document = JSON.parse(readFileSync(output, "utf8"));
  if (document.openapi !== "3.1.0" || !document.paths) {
    throw new Error("The generated admin OpenAPI document is invalid.");
  }

  console.log(
    "Using generated admin OpenAPI document (shared schemas unavailable).",
  );

  const result = spawnSync(
    process.execPath,
    [resolve(docs, "scripts/generate-api-pages.mjs")],
    { cwd: docs, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
