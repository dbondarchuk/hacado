import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { writeGeneratedFile } from "../packages/i18n/scripts/generate-locales-from-yaml.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

test("generated translations load at runtime and resolve to small declarations in TypeScript", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "hacado-i18n-"));
  try {
    fs.writeFileSync(path.join(directory, "package.json"), '{"type":"module"}');
    const legacy = path.join(directory, "admin.generated.ts");
    fs.writeFileSync(legacy, "export default { stale: true };");
    const output = path.join(directory, "admin.generated.js");
    const messages = {
      title: "Bonjour — Привіт",
      nested: { message: "Hello {name}", list: ["first", 2, false, null] },
      empty: {},
    };
    writeGeneratedFile(output, messages);

    assert.deepEqual(
      (await import(pathToFileURL(output).href)).default,
      messages,
    );
    assert.equal(fs.existsSync(legacy), false);
    const declaration = path.join(directory, "admin.generated.d.ts");
    assert.ok(fs.statSync(declaration).size < 1024);

    for (const allowJs of [false, true]) {
      const resolved = ts.resolveModuleName(
        "./admin.generated",
        path.join(directory, "loader.ts"),
        {
          module: ts.ModuleKind.ESNext,
          moduleResolution: ts.ModuleResolutionKind.Bundler,
          allowJs,
        },
        ts.sys,
      ).resolvedModule;
      assert.equal(path.normalize(resolved.resolvedFileName), declaration);
    }
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("shared AI bridge and contracts do not load orchestration or provider implementations", () => {
  const configPath = path.join(root, "packages/ui-admin-kit/tsconfig.json");
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  assert.equal(config.error, undefined);
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    path.dirname(configPath),
  );
  assert.deepEqual(parsed.errors, []);
  const program = ts.createProgram(
    [
      path.join(root, "packages/ai-avo/src/contracts.ts"),
      path.join(root, "packages/ui-admin-kit/src/components/ai/avo-bridge.ts"),
    ],
    {
      ...parsed.options,
      rootDir: root,
      noEmit: true,
      composite: false,
      incremental: false,
    },
  );
  const implementations = program
    .getSourceFiles()
    .filter((file) =>
      /\/packages\/(?:ai-core\/src\/(?:provider|image|usage)\/|ai-tools\/|ai-avo\/src\/(?:types|agents|orchestrator)\.ts)/.test(
        file.fileName.replaceAll("\\", "/"),
      ),
    );
  assert.deepEqual(
    implementations.map((file) => file.fileName),
    [],
  );
  for (const file of program.getRootFileNames()) {
    const source = program.getSourceFile(file);
    const diagnostics = program.getSemanticDiagnostics(source);
    assert.equal(
      diagnostics.length,
      0,
      ts.formatDiagnosticsWithColorAndContext(diagnostics, {
        getCanonicalFileName: (name) => name,
        getCurrentDirectory: () => root,
        getNewLine: () => "\n",
      }),
    );
  }
});
