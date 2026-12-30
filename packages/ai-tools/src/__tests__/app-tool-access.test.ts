import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createAIToolsSession } from "../session";

type InstalledApp = {
  app: ConnectedAppData;
  target: "company" | "member";
  tools: AppAIToolDefinition[];
  execute?: (name: string) => unknown;
};

function user(role: SessionUser["role"], memberId: string): SessionUser {
  return { role, memberId, subscriptionPlanTier: "solo" } as SessionUser;
}

function appTool(
  name: string,
  auth?: AppAIToolDefinition["auth"],
): AppAIToolDefinition {
  return {
    name,
    description: name,
    inputSchema: { type: "object", properties: {} },
    ...(auth ? { auth } : {}),
  };
}

function servicesFor(apps: InstalledApp[]): IServicesContainer {
  return {
    teamService: {
      getActiveMembers: async () => [{ _id: "owner-member", role: "owner" }],
    },
    connectedAppsService: {
      getAppMetadata: (appName: string) => {
        const match = apps.find((entry) => entry.app.name === appName);
        return match
          ? { target: match.target, minimumPlanTier: undefined }
          : undefined;
      },
      invokeAppsByScope: async (
        _scope: string,
        callback: (
          app: ConnectedAppData,
          service: {
            listAITools: () => Promise<AppAIToolDefinition[]>;
            executeAITool: (
              appData: ConnectedAppData,
              name: string,
            ) => Promise<unknown>;
          },
        ) => Promise<void>,
      ) => {
        for (const entry of apps) {
          await callback(entry.app, {
            listAITools: async () => entry.tools,
            executeAITool: async (_appData, name) =>
              entry.execute?.(name) ?? { ok: true, name },
          });
        }
      },
    },
  } as unknown as IServicesContainer;
}

function prefixed(appId: string, toolName: string) {
  return `app_${appId}__${toolName}`;
}

test("staff cannot list or run Google Business Profile tools", async () => {
  const appId = "gbp1";
  const services = servicesFor([
    {
      app: {
        _id: appId,
        name: "google-business-profile",
        memberId: "owner-member",
      } as ConnectedAppData,
      target: "company",
      tools: [
        appTool("get_google_business_listing", {
          requiredPermission: { resource: "app", action: "useCompany" },
        }),
      ],
    },
  ]);

  const session = await createAIToolsSession({
    consumer: "test",
    services,
    user: user("staff", "staff-member"),
  });

  const toolName = prefixed(appId, "get_google_business_listing");

  assert.equal(
    session.definitions.some((item) => item.name === toolName),
    false,
  );

  assert.deepEqual(await session.execute(toolName, {}), {
    error: "Tool not available for this user.",
  });
});

test("staff can use waitlist read tools and not Google Business Profile", async () => {
  const services = servicesFor([
    {
      app: {
        _id: "gbp1",
        name: "google-business-profile",
        memberId: "owner-member",
      } as ConnectedAppData,
      target: "company",
      tools: [
        appTool("get_google_business_listing", {
          requiredPermission: { resource: "app", action: "useCompany" },
        }),
      ],
    },
    {
      app: {
        _id: "wait1",
        name: "waitlist",
        memberId: "owner-member",
      } as ConnectedAppData,
      target: "company",
      tools: [
        appTool("get_waitlist_entries", {
          requiredPermission: { resource: "appointment", action: "read" },
        }),
      ],
    },
  ]);

  const session = await createAIToolsSession({
    consumer: "test",
    services,
    user: user("staff", "staff-member"),
  });

  assert.equal(
    session.definitions.some(
      (item) => item.name === prefixed("wait1", "get_waitlist_entries"),
    ),
    true,
  );

  assert.equal(
    session.definitions.some(
      (item) => item.name === prefixed("gbp1", "get_google_business_listing"),
    ),
    false,
  );

  assert.deepEqual(
    await session.execute(prefixed("wait1", "get_waitlist_entries"), {}),
    { ok: true, name: "get_waitlist_entries" },
  );
});

test("ungated company app tools default to useCompany", async () => {
  const services = servicesFor([
    {
      app: {
        _id: "co1",
        name: "legacy-company-app",
        memberId: "owner-member",
      } as ConnectedAppData,
      target: "company",
      tools: [appTool("legacy_read")],
    },
  ]);

  const staffSession = await createAIToolsSession({
    consumer: "test",
    services,
    user: user("staff", "staff-member"),
  });

  assert.equal(
    staffSession.definitions.some(
      (item) => item.name === prefixed("co1", "legacy_read"),
    ),
    false,
  );

  const ownerSession = await createAIToolsSession({
    consumer: "test",
    services,
    user: user("owner", "owner-member"),
  });

  assert.equal(
    ownerSession.definitions.some(
      (item) => item.name === prefixed("co1", "legacy_read"),
    ),
    true,
  );
});

test("staff cannot use another member's busy-events tools", async () => {
  const services = servicesFor([
    {
      app: {
        _id: "busy1",
        name: "busy-events",
        memberId: "other-member",
      } as ConnectedAppData,
      target: "member",
      tools: [
        appTool("get_busy_events", {
          requiredPermission: { resource: "app", action: "useUser" },
        }),
      ],
    },
  ]);

  const session = await createAIToolsSession({
    consumer: "test",
    services,
    user: user("staff", "staff-member"),
  });

  assert.equal(
    session.definitions.some(
      (item) => item.name === prefixed("busy1", "get_busy_events"),
    ),
    false,
  );
});

test("staff can use their own busy-events tools", async () => {
  const services = servicesFor([
    {
      app: {
        _id: "busy1",
        name: "busy-events",
        memberId: "staff-member",
      } as ConnectedAppData,
      target: "member",
      tools: [
        appTool("get_busy_events", {
          requiredPermission: { resource: "app", action: "useUser" },
        }),
      ],
    },
  ]);

  const session = await createAIToolsSession({
    consumer: "test",
    services,
    user: user("staff", "staff-member"),
  });

  assert.equal(
    session.definitions.some(
      (item) => item.name === prefixed("busy1", "get_busy_events"),
    ),
    true,
  );
});

test("staff can list gift card designs but cannot propose a sale", async () => {
  const services = servicesFor([
    {
      app: {
        _id: "gc1",
        name: "gift-card-studio",
        memberId: "owner-member",
      } as ConnectedAppData,
      target: "company",
      tools: [
        appTool("list_gift_card_designs", {
          requiredPermission: { resource: "giftCard", action: "read" },
        }),
        appTool("propose_record_gift_card_sale", {
          requiredPermission: { resource: "giftCard", action: "create" },
        }),
      ],
    },
  ]);

  const session = await createAIToolsSession({
    consumer: "test",
    services,
    user: user("staff", "staff-member"),
  });

  assert.equal(
    session.definitions.some(
      (item) => item.name === prefixed("gc1", "list_gift_card_designs"),
    ),
    true,
  );

  assert.equal(
    session.definitions.some(
      (item) => item.name === prefixed("gc1", "propose_record_gift_card_sale"),
    ),
    false,
  );
});

test("coordinator cannot use Google Business Profile tools", async () => {
  const services = servicesFor([
    {
      app: {
        _id: "gbp1",
        name: "google-business-profile",
        memberId: "owner-member",
      } as ConnectedAppData,
      target: "company",
      tools: [
        appTool("get_google_business_listing", {
          requiredPermission: { resource: "app", action: "useCompany" },
        }),
      ],
    },
  ]);

  const session = await createAIToolsSession({
    consumer: "test",
    services,
    user: user("coordinator", "coord-member"),
  });

  assert.equal(
    session.definitions.some(
      (item) => item.name === prefixed("gbp1", "get_google_business_listing"),
    ),
    false,
  );
});
