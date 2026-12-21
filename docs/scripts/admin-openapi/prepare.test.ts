import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmdirSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { test } from "node:test";

test("standalone docs build uses the generated OpenAPI document", () => {
  const parent = resolve(tmpdir());
  const temporary = mkdtempSync(join(parent, "hacado-docs-openapi-"));
  const relativePath = relative(parent, temporary);
  assert.ok(relativePath && !relativePath.startsWith(`..${sep}`));
  const scripts = join(temporary, "scripts");
  const publicDir = join(temporary, "public");
  const generatorDir = join(scripts, "admin-openapi");
  const contentDir = join(temporary, "content");
  const referenceDir = join(contentDir, "api-reference");
  const script = join(scripts, "prepare-admin-openapi.mjs");
  const pageScript = join(scripts, "generate-api-pages.mjs");
  const pageGenerator = join(generatorDir, "pages.mjs");
  const openApiDir = join(publicDir, "openapi");
  const adminDir = join(openApiDir, "admin");
  const document = join(adminDir, "schema.json");

  mkdirSync(scripts);
  mkdirSync(generatorDir);
  mkdirSync(publicDir);
  mkdirSync(openApiDir);
  mkdirSync(adminDir);
  try {
    copyFileSync(resolve(__dirname, "../prepare-admin-openapi.mjs"), script);
    copyFileSync(resolve(__dirname, "../generate-api-pages.mjs"), pageScript);
    copyFileSync(resolve(__dirname, "./pages.mjs"), pageGenerator);
    copyFileSync(
      resolve(__dirname, "../../public/openapi/admin/schema.json"),
      document,
    );
    const result = spawnSync(process.execPath, [script], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Using generated admin OpenAPI document/);
    assert.ok(existsSync(join(referenceDir, "appointments.mdx")));
    assert.ok(existsSync(join(referenceDir, "_meta.ts")));

    unlinkSync(document);
    const missing = spawnSync(process.execPath, [script], { encoding: "utf8" });
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /Run the docs prebuild with monorepo sources/);
  } finally {
    if (existsSync(document)) unlinkSync(document);
    if (existsSync(script)) unlinkSync(script);
    if (existsSync(pageScript)) unlinkSync(pageScript);
    if (existsSync(pageGenerator)) unlinkSync(pageGenerator);
    if (existsSync(referenceDir)) {
      for (const name of readdirSync(referenceDir))
        unlinkSync(join(referenceDir, name));
      rmdirSync(referenceDir);
    }
    if (existsSync(contentDir)) rmdirSync(contentDir);
    rmdirSync(generatorDir);
    rmdirSync(scripts);
    rmdirSync(adminDir);
    rmdirSync(openApiDir);
    rmdirSync(publicDir);
    rmdirSync(temporary);
  }
});
