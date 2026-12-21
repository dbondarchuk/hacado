import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { resolve, sep } from "node:path";

const pageMarker = "{/* Generated API reference page. Do not edit. */}";
const metaMarker = "// Generated API reference navigation. Do not edit.";
const methods = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
  "trace",
]);

function slugFor(name) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Collect sections from actual operations, preserving the document's tag order. */
export function getApiSections(document) {
  const used = new Set();
  for (const item of Object.values(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(item)) {
      if (!methods.has(method)) continue;
      const tags = operation.tags?.length ? operation.tags : ["Other"];
      for (const tag of tags) {
        if (typeof tag !== "string" || !tag.trim())
          throw new Error("OpenAPI operation tags must be non-empty strings.");
        used.add(tag);
      }
    }
  }

  const declared = Array.isArray(document.tags) ? document.tags : [];
  const descriptions = new Map(
    declared.map((tag) => [tag.name, tag.description]),
  );
  const ordered = [
    ...declared.map((tag) => tag.name).filter((name) => used.has(name)),
  ];
  for (const tag of used) if (!ordered.includes(tag)) ordered.push(tag);

  const slugs = new Set(["index", "tokens"]);
  return ordered.map((name) => {
    const slug = slugFor(name);
    if (!slug || slugs.has(slug))
      throw new Error(
        `OpenAPI tag "${name}" has an invalid or conflicting page slug "${slug}".`,
      );
    slugs.add(slug);
    return { name, slug, description: descriptions.get(name) ?? "" };
  });
}

/** Build the Nextra pages and navigation without importing application code. */
export function planApiReferencePages(document) {
  const sections = getApiSections(document);
  const meta = [
    metaMarker,
    'import type { MetaRecord } from "nextra";',
    "",
    "const meta: MetaRecord = {",
    '  index: "Introduction",',
    '  tokens: "API tokens",',
    ...sections.map(
      ({ slug, name }) =>
        `  ${/^[a-zA-Z_$][\w$]*$/.test(slug) ? slug : JSON.stringify(slug)}: ${JSON.stringify(name)},`,
    ),
    "};",
    "",
    "export default meta;",
    "",
  ].join("\n");
  const files = new Map([["_meta.ts", meta]]);

  for (const { name, slug, description } of sections) {
    const text = description || `Operations for ${name}.`;
    const page = [
      "---",
      `title: ${JSON.stringify(name)}`,
      `description: ${JSON.stringify(text)}`,
      "---",
      "",
      pageMarker,
      "",
      'import { AdminApiReference } from "../../components/admin-api-reference";',
      "",
      `<h1>{${JSON.stringify(`${name} API`)}}</h1>`,
      "",
      `<p>{${JSON.stringify(text)}}</p>`,
      "",
      "See [API tokens](/docs/api-reference/tokens) for authentication.",
      ...(name === "Apps" ? ["", "App-specific actions and endpoints are described in each app's API reference, where available. See the [Forms API reference](/docs/apps/forms/api-reference)."] : []),
      "",
      `<AdminApiReference section={${JSON.stringify(name)}} />`,
      "",
    ].join("\n");
    files.set(`${slug}.mdx`, page);
  }

  return files;
}

/** Only replace or remove files marked as generated. */
export function syncApiReferencePages(
  document,
  docsDir,
  { check = false } = {},
) {
  const target = resolve(docsDir, "content/api-reference");
  const files = planApiReferencePages(document);
  const writes = [];
  const removals = [];

  for (const [name, contents] of files) {
    const path = resolve(target, name);
    if (!path.startsWith(`${target}${sep}`))
      throw new Error("Invalid generated API page path.");
    const existing = existsSync(path) ? readFileSync(path, "utf8") : "";
    const marker = name === "_meta.ts" ? metaMarker : pageMarker;
    if (existing && !existing.includes(marker))
      throw new Error(`Refusing to overwrite a non-generated file: ${path}`);
    if (existing !== contents) {
      writes.push({ path, contents });
    }
  }

  if (existsSync(target)) {
    for (const name of readdirSync(target)) {
      if (!name.endsWith(".mdx") || files.has(name)) continue;
      const path = resolve(target, name);
      if (!path.startsWith(`${target}${sep}`))
        throw new Error("Invalid generated API page path.");
      if (!readFileSync(path, "utf8").includes(pageMarker)) continue;
      removals.push(path);
    }
  }

  if (!check && (writes.length || removals.length)) {
    mkdirSync(target, { recursive: true });
    for (const { path, contents } of writes) writeFileSync(path, contents);
    for (const path of removals) unlinkSync(path);
  }

  return writes.length === 0 && removals.length === 0;
}
