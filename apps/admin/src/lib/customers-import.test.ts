import assert from "node:assert/strict";
import { test } from "node:test";
import { chunkItems, CUSTOMER_IMPORT_BATCH_SIZE } from "./customers-import";

test("splits rows into import batches of 1000", () => {
  const rows = Array.from({ length: 2500 }, (_, index) => index);
  const chunks = chunkItems(rows, CUSTOMER_IMPORT_BATCH_SIZE);

  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, 1000);
  assert.equal(chunks[1].length, 1000);
  assert.equal(chunks[2].length, 500);
  assert.equal(chunks[0][0], 0);
  assert.equal(chunks[2][0], 2000);
});
