import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { syncApiReferencePages } from "./admin-openapi/pages.mjs";

const docs = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const document = JSON.parse(
  readFileSync(resolve(docs, "public/openapi/admin/schema.json"), "utf8"),
);
const check = process.argv.includes("--check");
if (!syncApiReferencePages(document, docs, { check }) && check) {
  console.error(
    "API reference pages are out of date. Run yarn generate:admin-openapi in docs.",
  );
  process.exitCode = 1;
}
