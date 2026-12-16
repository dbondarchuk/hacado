import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import { test } from "node:test";
import { preparedGiftCardDemoFields } from "./insight-materials";
test("prepared gift card previews use business and gift card demo values", async () => {
  const fields = await preparedGiftCardDemoFields({
    configurationService: {
      getConfigurations: async () => ({
        general: {
          name: "Studio",
          currency: "CAD",
          timeZone: "America/Toronto",
        },
        brand: { language: "en" },
      }),
    },
  } as unknown as IServicesContainer);

  assert.equal(fields.code, "ABC-XYZ-123");
  assert.equal(fields.to, "Jane Doe");
  assert.equal(fields.from, "Studio");
  assert.equal(fields.message, "Happy holidays!");
  assert.equal(fields.amount, "CA$100.00");
  assert.equal(fields.expiresAt.isValid, true);
});
