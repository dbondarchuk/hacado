import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { test } from "node:test";
import { syncApiReferencePages } from "./pages.mjs";

test("generated pages track tags without overwriting handwritten pages", () => {
  const parent = resolve(tmpdir());
  const temporary = mkdtempSync(join(parent, "hacado-api-pages-"));
  const relativePath = relative(parent, temporary);
  assert.ok(relativePath && !relativePath.startsWith(`..${sep}`));
  const content = join(temporary, "content");
  const reference = join(content, "api-reference");
  const original = {
    tags: [{ name: "Customers" }],
    paths: { "/customers": { get: { tags: ["Customers"] } } },
  };
  const extended = {
    tags: [...original.tags, { name: "Gift Cards" }],
    paths: {
      ...original.paths,
      "/gift-cards": { get: { tags: ["Gift Cards"] } },
    },
  };

  try {
    assert.equal(
      syncApiReferencePages(original, temporary, { check: true }),
      false,
    );
    syncApiReferencePages(original, temporary);
    assert.equal(
      syncApiReferencePages(original, temporary, { check: true }),
      true,
    );
    const meta = join(reference, "_meta.ts");
    const oldMeta = readFileSync(meta, "utf8");
    const manual = join(reference, "gift-cards.mdx");
    writeFileSync(manual, "Handwritten page");
    assert.throws(
      () => syncApiReferencePages(extended, temporary),
      /non-generated/,
    );
    assert.equal(readFileSync(meta, "utf8"), oldMeta);
    assert.equal(readFileSync(manual, "utf8"), "Handwritten page");

    unlinkSync(manual);
    syncApiReferencePages(extended, temporary);
    assert.ok(existsSync(manual));
    assert.match(readFileSync(meta, "utf8"), /"gift-cards": "Gift Cards"/);
    assert.equal(
      syncApiReferencePages(original, temporary, { check: true }),
      false,
    );
    syncApiReferencePages(original, temporary);
    assert.equal(existsSync(manual), false);
    assert.equal(
      syncApiReferencePages(original, temporary, { check: true }),
      true,
    );
  } finally {
    if (existsSync(reference)) {
      for (const name of readdirSync(reference))
        unlinkSync(join(reference, name));
      rmdirSync(reference);
    }
    if (existsSync(content)) rmdirSync(content);
    rmdirSync(temporary);
  }
});
