import { sendCommunicationRequestSchema } from "@hacado/types/communication";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  resolveTemplateResources,
  type TemplateResourceProvider,
} from "./index";

const context = {
  services: {} as IServicesContainer,
  user: {
    organizationId: "org",
    role: "owner",
    subscriptionPlanTier: "studio",
  } as SessionUser,
};

const provider: TemplateResourceProvider = {
  definition: {
    provider: "core:loyalty",
    asset: "loyalty",
    roots: ["loyalty"],
    label: "loyalty",
    permissions: [],
  },
  resolve: async (_context, id) => ({
    arguments: { loyalty: { points: id === "one" ? 50 : 0 } },
    version: "current",
  }),
};

const binding = {
  provider: "core:loyalty",
  asset: "loyalty",
  resourceId: "one",
  revision: "current",
};

test("resolves a provider without a URL for reusable communication templates", async () => {
  assert.deepEqual(
    await resolveTemplateResources(
      context,
      "You have {{loyalty.points}} points",
      [binding],
      [provider],
    ),
    { loyalty: { points: 50 } },
  );

  await assert.rejects(
    resolveTemplateResources(context, "{{loyalty.points}}", [], [provider]),
    /select a required/i,
  );

  await assert.rejects(
    resolveTemplateResources(
      context,
      "{{loyalty.points}}",
      [{ ...binding, revision: "stale" }],
      [provider],
    ),
    /changed/i,
  );

  await assert.rejects(
    resolveTemplateResources(
      context,
      "{{loyalty.points}}",
      [binding, binding],
      [provider],
    ),
    /duplicate/i,
  );

  await assert.rejects(
    resolveTemplateResources(
      context,
      "{{loyalty.points}}",
      [{ ...binding, provider: "unknown" }],
      [provider],
    ),
    /unknown/i,
  );
});

test("communication requests carry generic reviewed resource references", () => {
  const parsed = sendCommunicationRequestSchema.parse({
    customerId: "0123456789abcdef01234567",
    channel: "email",
    subject: "{{loyalty.points}}",
    content: { id: "root", type: "EmailLayout", data: {} },
    resourceBindings: [binding],
  });

  assert.equal(parsed.channel, "email");
  if (parsed.channel === "email") {
    assert.deepEqual(parsed.resourceBindings, [binding]);
  }
});

test("requires an unavailable payment provider for unguarded payment fields", async () => {
  for (const content of [
    "Pay {{paymentLink}}",
    "Due {{payment.amountFormatted}}",
  ]) {
    await assert.rejects(
      resolveTemplateResources(context, content, [], []),
      /required template resource is unavailable/i,
    );
  }

  assert.deepEqual(
    await resolveTemplateResources(
      context,
      "{{#paymentLink}}Pay {{payment.amountFormatted}} at {{paymentLink}}{{/paymentLink}}",
      [],
      [],
    ),
    {},
  );
});

test("allows an absent guarded resource and rejects conflicting providers", async () => {
  assert.deepEqual(
    await resolveTemplateResources(
      context,
      "{{#loyalty}}You have {{loyalty.points}} points{{/loyalty}}",
      [],
      [provider],
    ),
    {},
  );

  const second = {
    ...provider,
    definition: { ...provider.definition, provider: "core:second" },
  };

  assert.deepEqual(
    await resolveTemplateResources(
      context,
      "{{loyalty.points}}",
      [binding],
      [provider, second],
    ),
    { loyalty: { points: 50 } },
  );

  await assert.rejects(
    resolveTemplateResources(
      context,
      "{{loyalty.points}}",
      [binding, { ...binding, provider: "core:second" }],
      [provider, second],
    ),
    /conflict/i,
  );

  const unsafe = {
    ...provider,
    definition: { ...provider.definition, roots: ["__proto__"] },
  };

  await assert.rejects(
    resolveTemplateResources(context, "{{__proto__}}", [], [unsafe]),
    /invalid template resource/i,
  );

  const incomplete = {
    ...provider,
    resolve: async () => ({
      arguments: { loyalty: undefined },
      version: "current",
    }),
  };

  await assert.rejects(
    resolveTemplateResources(
      context,
      "{{loyalty.points}}",
      [binding],
      [incomplete],
    ),
    /required template resource argument/i,
  );

  const restricted = {
    ...provider,
    definition: { ...provider.definition, feature: "discounts" as const },
  };

  await assert.rejects(
    resolveTemplateResources(
      { ...context, user: { ...context.user, subscriptionPlanTier: "free" } },
      "{{loyalty.points}}",
      [binding],
      [restricted],
    ),
    (error: unknown) =>
      error instanceof Error && "status" in error && error.status === 402,
  );
});

test("app-provided links must resolve to an HTTP URL", async () => {
  const link = {
    ...provider,
    definition: { ...provider.definition, roots: ["url"], linkRoot: "url" },
    resolve: async () => ({
      arguments: { url: "javascript:alert(1)" },
      version: "current",
    }),
  };

  await assert.rejects(
    resolveTemplateResources(context, "{{url}}", [binding], [link]),
    /link is unavailable/i,
  );
});

test("discount resources are resolved server-side and rechecked for access and freshness", async () => {
  const discount = {
    _id: "offer",
    name: "Welcome",
    enabled: true,
    type: "percentage",
    value: 20,
    codes: ["RETURN20"],
    updatedAt: new Date("2026-01-01T00:00:00Z"),
  };

  const services = {
    catalogService: { getDiscount: async () => discount },
    configurationService: {
      getConfigurations: async () => ({
        brand: { language: "en-CA" },
        general: { currency: "CAD", timeZone: "UTC" },
      }),
    },
  } as unknown as IServicesContainer;

  const current = { ...context, services };
  const selected = {
    provider: "core:discount",
    asset: "discount",
    resourceId: "offer",
    revision: discount.updatedAt.toISOString(),
  };

  const result = await resolveTemplateResources(
    current,
    "Use {{discountOffer.code}}",
    [selected],
  );

  assert.equal((result.discountOffer as any).code, "RETURN20");
  await assert.rejects(
    resolveTemplateResources(current, "{{discountOffer.code}}", [
      { ...selected, revision: "stale" },
    ]),
    /changed/i,
  );

  await assert.rejects(
    resolveTemplateResources(
      { ...current, user: { ...current.user, subscriptionPlanTier: "free" } },
      "{{discountOffer.code}}",
      [selected],
    ),
    /access/i,
  );

  discount.enabled = false;
  await assert.rejects(
    resolveTemplateResources(current, "{{discountOffer.code}}", [selected]),
    /unavailable|expired/i,
  );
});
