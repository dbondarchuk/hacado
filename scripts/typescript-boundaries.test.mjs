import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { writeGeneratedFile } from "../packages/i18n/scripts/generate-locales-from-yaml.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory()
      ? sourceFiles(file)
      : /\.tsx?$/.test(entry.name)
        ? [file]
        : [];
  });
}

test("workspace package exports use explicit file paths without custom resolution conditions", () => {
  const manifests = [path.join(root, "package.json")];
  for (const directory of ["apps", "packages"]) {
    for (const entry of fs.readdirSync(path.join(root, directory), {
      withFileTypes: true,
    })) {
      const manifest = path.join(root, directory, entry.name, "package.json");
      if (entry.isDirectory() && fs.existsSync(manifest))
        manifests.push(manifest);
    }
  }
  for (const file of manifests) {
    const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!manifest.exports || typeof manifest.exports === "string") continue;
    for (const [subpath, target] of Object.entries(manifest.exports)) {
      assert.equal(
        typeof target,
        "string",
        `${path.relative(root, file)} export ${subpath} must name a file`,
      );
    }
  }
});

test("core packages and insight tests do not import app implementations or application aliases", () => {
  const directories = [
    "ai-core",
    "ai-builder-core",
    "ai-builder-email",
    "ai-builder-page",
    "ai-avo",
    "types",
    "utils",
  ].map((name) => path.join(root, "packages", name, "src"));
  directories.push(path.join(root, "packages/services/src/avo-insights"));
  const files = directories.flatMap(sourceFiles);
  files.push(
    path.join(
      root,
      "packages/services/src/events/handlers/avo-insights-handler.ts",
    ),
  );
  const violations = [];
  for (const file of files) {
    const source = ts.createSourceFile(
      file,
      fs.readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(node) {
      if (ts.isStringLiteral(node)) {
        const specifier = node.text;
        const resolved = specifier.startsWith(".")
          ? path
              .relative(root, path.resolve(path.dirname(file), specifier))
              .replaceAll("\\", "/")
          : specifier;
        if (
          specifier.startsWith("@/") ||
          specifier === "@hacado/app-store" ||
          specifier.startsWith("@hacado/app-store/") ||
          /^(?:apps\/|packages\/app-store\/)/.test(resolved)
        ) {
          violations.push(`${path.relative(root, file)}: ${specifier}`);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  assert.deepEqual(violations, []);
});

test("Avo client components and browser contracts do not import the server logger", () => {
  const files = [
    ...sourceFiles(path.join(root, "apps/admin/src/components/admin/avo")),
    ...sourceFiles(
      path.join(root, "apps/admin/src/components/admin/dashboard/avo-insights"),
    ),
    path.join(root, "packages/ai-avo/src/contracts.ts"),
    path.join(root, "packages/ai-avo/src/context-window.ts"),
    path.join(root, "packages/api-sdk/src/admin/avo-insights.ts"),
    path.join(root, "packages/ui-admin-kit/src/components/ai/avo-bridge.ts"),
  ];
  const violations = files
    .filter((file) => {
      const source = ts.createSourceFile(
        file,
        fs.readFileSync(file, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      return source.statements.some(
        (statement) =>
          ts.isImportDeclaration(statement) &&
          ts.isStringLiteral(statement.moduleSpecifier) &&
          statement.moduleSpecifier.text === "@hacado/logger",
      );
    })
    .map((file) => path.relative(root, file));
  assert.deepEqual(violations, []);
});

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
