import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  discoverAppTemplateResources,
  resolveTemplateResources,
} from "./index";

test("discovers authorized app resources and rechecks the selected target", async () => {
  let connected = true;
  const app = {
    _id: "app1",
    name: "loyalty",
    status: "connected",
    organizationId: "org",
    memberId: "owner",
  };

  const definition = {
    provider: "app:app1",
    asset: "app:app1:points",
    roots: ["loyalty"],
    label: "Loyalty",
    permissions: [],
  };

  const provider = {
    getTemplateResourceDefinitions: async () => [definition],
    listTemplateResourceOptions: async () => ({
      items: [{ id: "record", label: "Points" }],
      hasMore: false,
    }),
    resolveTemplateResource: async (
      _app: unknown,
      _asset: string,
      _id: string,
      target: { customerId: string },
    ) =>
      target.customerId === "customer"
        ? { arguments: { loyalty: { points: 50 } }, version: "v1" }
        : null,
  };

  const services = {
    teamService: {
      getActiveMembers: async () => [{ _id: "owner", role: "owner" }],
    },
    connectedAppsService: {
      getAppsByScope: async () => (connected ? [app] : []),
      getAppMetadata: () => ({ target: "company", minimumPlanTier: "solo" }),
      getAppService: async () => ({ app, service: provider }),
    },
  } as unknown as IServicesContainer;

  const user = {
    id: "user",
    organizationId: "org",
    memberId: "owner",
    role: "owner",
    subscriptionPlanTier: "studio",
  } as SessionUser;

  const target = { customerId: "customer" };
  const found = await discoverAppTemplateResources(services, user, target);
  assert.equal(found.length, 1);
  const binding = {
    provider: definition.provider,
    asset: definition.asset,
    resourceId: "record",
    revision: "v1",
  };

  assert.deepEqual(
    await resolveTemplateResources(
      { services, user, ...target },
      "{{loyalty.points}}",
      [binding],
      found.map((item) => item.provider),
    ),
    { loyalty: { points: 50 } },
  );

  const other = await discoverAppTemplateResources(services, user, {
    customerId: "other",
  });

  await assert.rejects(
    resolveTemplateResources(
      { services, user, customerId: "other" },
      "{{loyalty.points}}",
      [binding],
      other.map((item) => item.provider),
    ),
    /no longer available/i,
  );

  connected = false;
  const revoked = await discoverAppTemplateResources(services, user, target);
  await assert.rejects(
    resolveTemplateResources(
      { services, user, ...target },
      "{{loyalty.points}}",
      [binding],
      revoked.map((item) => item.provider),
    ),
    /unknown/i,
  );

  connected = true;
  assert.equal(
    (
      await discoverAppTemplateResources(
        services,
        { ...user, subscriptionPlanTier: "free" },
        target,
      )
    ).length,
    0,
  );

  provider.getTemplateResourceDefinitions = async () => [
    { ...definition, provider: "app:other" },
  ];

  assert.equal(
    (await discoverAppTemplateResources(services, user, target)).length,
    0,
  );
});
