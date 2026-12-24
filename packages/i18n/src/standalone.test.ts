import assert from "node:assert/strict";
import { test } from "node:test";
import { getAvoTaskNotificationText } from "./standalone";

test("loads localized task notification text without a request", async () => {
  assert.equal(
    (await getAvoTaskNotificationText("en")).title,
    "Avo has an update",
  );

  assert.equal(
    (await getAvoTaskNotificationText("fr-CA")).title,
    "Avo a une mise à jour",
  );

  assert.equal(
    (await getAvoTaskNotificationText("unknown")).title,
    "Avo has an update",
  );
});
