import {
  MockAIProvider,
  registerAIProvider,
  resetAIProvidersForTests,
  resetTaskConfigurationForTests,
  setTaskConfiguration,
} from "@hacado/ai-builder-core";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { generateOutreach, outreachRequestSchema } from "./outreach";

afterEach(() => {
  resetAIProvidersForTests();
  resetTaskConfigurationForTests();
});

test("Avo drafts outreach using business, services, current message and instructions", async () => {
  let calls = 0;
  registerAIProvider(
    new MockAIProvider((input) => {
      calls++;
      const system = input.messages.find(
        (message) => message.role === "system",
      )!.content;

      const payload = JSON.parse(
        input.messages.find((message) => message.role === "user")!.content,
      );

      assert.match(system, /Instagram DM/);
      assert.match(system, /WELCOME20/);
      assert.match(system, /- Dmytro/);
      assert.match(system, /do not guess a name/);
      assert.equal(payload.prospectDetails.name, "Willow Salon");
      assert.equal(payload.prospectDetails.category, "hair-salon");
      assert.equal(payload.prospectDetails.city, "Toronto");
      assert.equal(payload.prospectDetails.services[0].name, "Color");
      assert.equal(payload.prospectDetails.services[0].group, "Hair");
      assert.equal(payload.instruction, "Write an email");
      assert.equal(payload.currentMessage, "Earlier draft");
      assert.equal(payload.prospectDetails.opener_variant, "B");
      assert.equal(payload.prospectDetails.notes, "Books via Instagram");
      assert.equal(payload.senderName, undefined);
      return calls === 1
        ? { text: "invalid" }
        : {
            text: "",
            toolCalls: [
              {
                id: "draft",
                name: "submit_outreach",
                arguments: {
                  opener_variant: "B",
                  subject: "A booking website",
                  message: "Hello Willow!",
                },
              },
            ],
          };
    }),
  );

  setTaskConfiguration("copywriting", {
    provider: "mock",
    model: "mock-model",
  });

  const input = outreachRequestSchema.parse({
    business: {
      businessName: "Willow Salon",
      industry: "hair-salon",
      address: { addressLocality: "Toronto" },
    },
    services: [{ name: "Color", group: "Hair" }],
    instruction: "Write an email",
    openerVariant: "B",
    notes: "Books via Instagram",
    includeDiscount: true,
    currentMessage: "Earlier draft",
  });

  assert.deepEqual(await generateOutreach(input), {
    opener_variant: "B",
    subject: "A booking website",
    message: "Hello Willow!",
  });

  assert.equal(calls, 2);
});

test("outreach input validates context and defaults to no extra instructions", () => {
  const input = outreachRequestSchema.parse({
    business: { businessName: "Studio" },
    services: [],
  });

  assert.equal(input.instruction, "");
  assert.equal(input.currentMessage, "");
  assert.equal(input.openerVariant, "");
  assert.equal(input.includeDiscount, false);
  assert.equal(
    outreachRequestSchema.safeParse({
      business: { businessName: "Studio" },
      services: [],
      senderName: "Someone else",
    }).success,
    false,
  );

  assert.equal(
    outreachRequestSchema.safeParse({
      business: { businessName: "" },
      services: [],
    }).success,
    false,
  );
});

test("discount is omitted by default even when an earlier draft contained one", async () => {
  registerAIProvider(
    new MockAIProvider((input) => {
      const system = input.messages.find(
        (message) => message.role === "system",
      )!.content;

      assert.doesNotMatch(system, /WELCOME20/);
      assert.match(system, /Do not include discounts/);
      return {
        text: "",
        toolCalls: [
          {
            id: "draft",
            name: "submit_outreach",
            arguments: { opener_variant: "B", message: "Hi!" },
          },
        ],
      };
    }),
  );

  setTaskConfiguration("copywriting", {
    provider: "mock",
    model: "mock-model",
  });

  const input = outreachRequestSchema.parse({
    business: { businessName: "Studio" },
    services: [],
    currentMessage: "Use WELCOME20",
  });

  assert.equal((await generateOutreach(input)).message, "Hi!");
});
