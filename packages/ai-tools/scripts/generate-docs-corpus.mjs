import fs from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "../../..");
const docsRoot = path.join(repoRoot, "docs/content");
const outPath = path.join(
  repoRoot,
  "packages/ai-tools/src/platform/docs-corpus.generated.json",
);

if (!fs.existsSync(docsRoot)) {
  console.warn(
    `[generate-docs-corpus] ${docsRoot} not found; writing empty corpus to ${outPath}`,
  );

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, "[]\n");
  process.exit(0);
}

const files = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (/\.(md|mdx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
}

walk(docsRoot);

const pages = [];

for (const filePath of files) {
  const rel = path
    .relative(docsRoot, filePath)
    .replace(/\\/g, "/")
    .replace(/\.(md|mdx)$/, "");

  const raw = fs.readFileSync(filePath, "utf8");

  let title = rel.split("/").pop() ?? rel;
  let body = raw;

  const frontmatter = raw.match(/^---\n([\s\S]*?)\n---/);
  if (frontmatter) {
    body = raw.slice(frontmatter[0].length);
    const titleMatch = frontmatter[1].match(/title:\s*["']?([^"'\n]+)/i);
    if (titleMatch) title = titleMatch[1].trim();
  }

  const heading = body.match(/^#\s+(.+)/m);
  if (heading) title = heading[1].trim();

  const text = body
    .replace(/[#>*`[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const excerpt = text.slice(0, 220) + (text.length > 220 ? "…" : "");
  const urlPath = rel.replace(/(^|\/)index$/, "");

  pages.push({
    title,
    path: rel,
    url: urlPath
      ? `https://docs.hacado.com/docs/${urlPath}`
      : "https://docs.hacado.com/docs",
    excerpt,
  });
}

pages.sort((a, b) => a.path.localeCompare(b.path));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(pages, null, 2)}\n`);
console.log(`Wrote ${pages.length} pages to ${outPath}`);
