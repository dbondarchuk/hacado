import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveGiftCardProposalImages } from "./resolve-proposal-images";
import type { GiftCardAiProposal } from "./schema";

function proposal(): GiftCardAiProposal {
  return {
    design: {
      canvas: {
        width: 800,
        height: 500,
        background: { type: "image", image: { src: "pending:holiday" } },
      },
      elements: [{ id: "photo", type: "image", src: "pending:flowers" }],
    },
    imageQueries: [{ id: "photo", query: "spring flowers" }],
    canvasBackgroundImageQuery: "holiday",
  } as GiftCardAiProposal;
}

it("resolves private gift card images through the supplied server search", async () => {
  const original = proposal();
  const queries: string[] = [];
  const result = await resolveGiftCardProposalImages(
    original,
    "https://studio.example",
    async (query) => {
      queries.push(query);
      return `https://images.example/${encodeURIComponent(query)}.jpg`;
    },
  );

  assert.deepEqual(queries.sort(), ["holiday", "spring flowers"]);
  assert.equal(
    (result.elements[0] as { src: string }).src,
    "https://images.example/spring%20flowers.jpg",
  );

  assert.equal(
    (original.design.elements[0] as { src: string }).src,
    "pending:flowers",
  );
});

it("removes unresolved placeholders when stock search is not configured", async () => {
  const result = await resolveGiftCardProposalImages(
    proposal(),
    "https://studio.example",
    async () => undefined,
  );

  assert.equal((result.elements[0] as { src: string }).src, "");
  assert.equal(result.canvas.background, undefined);
  assert.ok(!JSON.stringify(result).includes("pending:"));
});
