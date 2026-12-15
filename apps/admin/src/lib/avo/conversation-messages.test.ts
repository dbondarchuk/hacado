import assert from "node:assert/strict";
import test from "node:test";
import { pruneAvoMedia, storeAvoTurn } from "./conversation-messages";
import type { StoredAvoMessage } from "./conversation-store";

function conversation(): StoredAvoMessage[] {
  return Array.from({ length: 24 }, (_, index) => ({
    id: `message-${index}`,
    role: index % 2 ? "assistant" : "user",
    content: "A turn",
    createdAt: index,
    ...(index === 0 || index === 22
      ? {
          imageAnalysis: `Reference ${index}`,
          segments: [
            {
              type: "media" as const,
              items: [
                {
                  storageKey: `private/avo-inspections/${index === 0 ? "aaa" : "bbb"}.png`,
                  url: "/image",
                  labelKey: "avo.images.reference",
                },
              ],
            },
          ],
        }
      : {}),
  }));
}

test("retrying at the context limit retains older images and the retried user's references", () => {
  const previous = conversation();
  previous[22]!.deliveryFailed = true;
  const next = pruneAvoMedia(
    storeAvoTurn(
      previous,
      { id: "message-22", role: "user", content: "Retry", createdAt: 25 },
      {
        id: "retry-request",
        role: "assistant",
        content: "Done",
        createdAt: 26,
      },
    ),
  );

  assert.equal(next.length, 24);
  assert.deepEqual(next[0]!.segments, previous[0]!.segments);
  assert.equal(next[0]!.imageAnalysis, "Reference 0");
  assert.deepEqual(next[22]!.segments, previous[22]!.segments);
  assert.equal(next[22]!.imageAnalysis, "Reference 22");
  assert.equal(next[22]!.deliveryFailed, undefined);
  assert.equal(next[23]!.id, "retry-request");
  assert.equal(previous[23]!.id, "message-23");
  assert.equal(previous[22]!.deliveryFailed, true);
});

test("a new turn still prunes images that actually leave the context", () => {
  const previous = conversation();
  const next = pruneAvoMedia(
    storeAvoTurn(
      previous,
      { id: "new-user", role: "user", content: "Continue", createdAt: 25 },
      { id: "new-request", role: "assistant", content: "Done", createdAt: 26 },
    ),
  );

  assert.equal(next.length, 26);
  assert.deepEqual(next[0]!.segments, []);
  assert.equal(next[0]!.imageAnalysis, undefined);
  assert.deepEqual(next[22]!.segments, previous[22]!.segments);
  assert.equal(previous[0]!.segments?.length, 1);
});
