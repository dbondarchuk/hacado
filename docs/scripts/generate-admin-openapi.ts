import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { buildAdminOpenApi } from "./admin-openapi/contract";
import { syncApiReferencePages } from "./admin-openapi/pages.mjs";

const output = resolve(__dirname, "../public/openapi/admin/schema.json");
const document = buildAdminOpenApi();
const generated = `${JSON.stringify(document, null, 2)}\n`;

if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(output, "utf8");
  } catch {
    // A missing generated file must fail the check.
  }
  if (current !== generated) {
    console.error(
      "Admin OpenAPI is out of date. Run yarn generate:admin-openapi in docs.",
    );
    process.exitCode = 1;
  }
  if (
    !syncApiReferencePages(document, resolve(__dirname, ".."), { check: true })
  ) {
    console.error(
      "API reference pages are out of date. Run yarn generate:admin-openapi in docs.",
    );
    process.exitCode = 1;
  }
} else {
  syncApiReferencePages(document, resolve(__dirname, ".."));
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, generated);
  console.log(`Generated ${output}`);
}
