import type { TEditorBlock } from "@hacado/builder/editor-types";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as z from "zod";
import { createRegistryAdapter } from "../adapters";
import { searchCatalogFonts } from "../discovery/search";
import { toolsForBuilder } from "../tools/definitions";
import { executeBuilderAITool } from "../tools/executor";
import type { SelectionContextPayload } from "../types";

describe("searchCatalogFonts", () => {
  it("returns exact catalog family names for a query", () => {
    const hits = searchCatalogFonts({ query: "cormorant", limit: 10 });

    assert.ok(hits.length > 0);
    assert.ok(hits.some((hit) => hit.family.includes("Cormorant")));
    assert.ok(hits.every((hit) => typeof hit.category === "string"));
    assert.ok(hits.every((hit) => Array.isArray(hit.variants)));
  });

  it("filters by category", () => {
    const hits = searchCatalogFonts({
      query: "display",
      category: "serif",
      limit: 15,
    });

    assert.ok(hits.every((hit) => hit.category === "serif"));
  });

  it("ranks exact family matches first", () => {
    const hits = searchCatalogFonts({ query: "Roboto", limit: 5 });

    assert.equal(hits[0]?.family, "Roboto");
  });
});

describe("searchFonts tool", () => {
  it("is available for page/footer and hidden for email", () => {
    assert.ok(
      toolsForBuilder("page").some((tool) => tool.name === "searchFonts"),
    );

    assert.ok(
      toolsForBuilder("footer").some((tool) => tool.name === "searchFonts"),
    );

    assert.ok(
      !toolsForBuilder("email").some((tool) => tool.name === "searchFonts"),
    );

    assert.ok(
      !toolsForBuilder("text-message").some(
        (tool) => tool.name === "searchFonts",
      ),
    );
  });

  it("teaches Repeatable on page/footer tools and keeps email on Foreach", () => {
    const pagePropose = toolsForBuilder("page").find(
      (tool) => tool.name === "proposeDocumentOperations",
    );

    const emailPropose = toolsForBuilder("email").find(
      (tool) => tool.name === "proposeDocumentOperations",
    );

    const pageSchemas = toolsForBuilder("page").find(
      (tool) => tool.name === "getBlockSchemas",
    );

    assert.ok(pagePropose?.description.includes("set-block-repeatable"));
    assert.ok(pagePropose?.description.includes("Prefer Repeatable"));
    assert.ok(pageSchemas?.description.includes("Prefer Repeatable"));
    assert.ok(emailPropose?.description.includes("ForeachContainer"));
    assert.equal(
      emailPropose?.description.includes("set-block-repeatable"),
      false,
    );
  });

  it("executes for page builder via tool executor", async () => {
    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          schema: z.object({ props: z.object({}).passthrough() }),
        },
      ],
      styles: [],
      designTokens: [],
    });

    const document = {
      id: "root",
      type: "PageLayout",
      data: { props: {}, childrenIds: [] },
    } as unknown as TEditorBlock;

    const selection: SelectionContextPayload = {
      builder: "page",
      documentRevision: "rev",
      selectionType: "document",
      selectedBlockIds: [],
      selectedBlockTypes: [],
    };

    const result = (await executeBuilderAITool(
      "searchFonts",
      { query: "Playfair", limit: 5 },
      { adapter, document, selection },
    )) as { fonts: Array<{ family: string }>; hint: string };

    assert.ok(result.fonts.length > 0);
    assert.ok(result.fonts.some((font) => font.family.includes("Playfair")));
    assert.match(result.hint, /family/i);
  });
});
