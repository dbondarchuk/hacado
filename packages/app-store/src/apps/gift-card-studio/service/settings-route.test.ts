import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { GiftCardStudioConnectedApp as GiftCardStudioType } from "./service";

test("studio settings persist and reload expiration and email templates", async () => {
  const originalCssLoader = require.extensions[".css"];
  require.extensions[".css"] = () => {};
  let GiftCardStudioConnectedApp: typeof GiftCardStudioType;
  try {
    GiftCardStudioConnectedApp =
      require("./service").GiftCardStudioConnectedApp;
  } finally {
    if (originalCssLoader) require.extensions[".css"] = originalCssLoader;
    else delete require.extensions[".css"];
  }

  const appData = {
    _id: "app",
    organizationId: "org",
    data: {
      expirationMonths: 12,
      minAmount: 5,
      maxAmount: 100,
      emailTemplateIdToPurchaser: "buyer",
      emailTemplateIdToRecipient: "recipient",
    },
  } as ConnectedAppData;

  const app = new GiftCardStudioConnectedApp({
    organizationId: "org",
    services: {},
    update: async ({ data }: { data: unknown }) => {
      appData.data = data;
    },
  } as unknown as IConnectedAppProps);

  const user = {} as Parameters<typeof app.processAdminCall>[3];
  const save = async (settings: Record<string, unknown>) => {
    const request = new Request("http://localhost", {
      method: "PUT",
      body: JSON.stringify(settings),
    });

    return app.processAdminCall(appData, ["settings"], request, user);
  };

  const read = async () => {
    const response = await app.processAdminCall(
      appData,
      ["settings"],
      new Request("http://localhost"),
      user,
    );

    return (response as Response).json();
  };

  await save({
    expirationMonths: null,
    emailTemplateIdToPurchaser: null,
    emailTemplateIdToRecipient: null,
  });

  assert.deepEqual(await read(), {
    expirationMonths: null,
    minAmount: 5,
    maxAmount: 100,
    emailTemplateIdToPurchaser: null,
    emailTemplateIdToRecipient: null,
  });

  await save({
    expirationMonths: 60,
    emailTemplateIdToPurchaser: "new-buyer",
    emailTemplateIdToRecipient: "new-recipient",
  });

  assert.deepEqual(await read(), {
    expirationMonths: 60,
    minAmount: 5,
    maxAmount: 100,
    emailTemplateIdToPurchaser: "new-buyer",
    emailTemplateIdToRecipient: "new-recipient",
  });

  await save({ emailTemplateIdToPurchaser: null });
  assert.deepEqual(await read(), {
    expirationMonths: 60,
    minAmount: 5,
    maxAmount: 100,
    emailTemplateIdToPurchaser: null,
    emailTemplateIdToRecipient: "new-recipient",
  });
});
