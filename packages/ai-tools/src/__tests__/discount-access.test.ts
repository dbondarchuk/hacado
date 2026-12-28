import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createAIToolsSession } from "../session";

test("discount search is hidden and cannot run on Free, but is available on Solo", async () => {
  let reads = 0;
  const services = {
    connectedAppsService: { invokeAppsByScope: async () => {} },
    catalogService: {
      getDiscounts: async () => {
        reads++;
        return { items: [], total: 0 };
      },
    },
  } as unknown as IServicesContainer;

  const user = { role: "owner", subscriptionPlanTier: "free" } as SessionUser;
  const free = await createAIToolsSession({ consumer: "test", services, user });
  assert.ok(
    !free.definitions.some((item) => item.name === "platform_searchDiscounts"),
  );

  assert.deepEqual(await free.execute("platform_searchDiscounts", {}), {
    error: "Tool not available for this user.",
  });

  assert.equal(reads, 0);
  const unresolved = await createAIToolsSession({
    consumer: "test",
    services,
    user: { ...user, subscriptionPlanTier: null },
  });

  assert.ok(
    unresolved.definitions.some(
      (item) => item.name === "platform_searchDiscounts",
    ),
  );

  const exempt = await createAIToolsSession({
    consumer: "test",
    services,
    user: { ...user, subscriptionPlanTier: null, feesExempt: true },
  });

  assert.ok(
    exempt.definitions.some((item) => item.name === "platform_searchDiscounts"),
  );

  const solo = await createAIToolsSession({
    consumer: "test",
    services,
    user: { ...user, subscriptionPlanTier: "solo" },
  });

  assert.ok(
    solo.definitions.some((item) => item.name === "platform_searchDiscounts"),
  );

  await solo.execute("platform_searchDiscounts", {});
  assert.equal(reads, 1);
});
