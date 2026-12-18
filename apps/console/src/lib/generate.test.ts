import {
  MockAIProvider,
  registerAIProvider,
  resetAIProvidersForTests,
  resetTaskConfigurationForTests,
  setTaskConfiguration,
} from "@hacado/ai-builder-core";
import { createPageBuilderAIAdapter } from "@hacado/ai-builder-page/server";
import type { TEditorConfiguration } from "@hacado/builder/editor-types";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { galleryDirection, galleryDirectionPrompt } from "./gallery-direction";
import { generateProspectDemoPage } from "./generate";
import { searchHomePatterns } from "./home-patterns";
import {
  homeStyleDirection,
  planHomePage,
  reviewHomePage,
} from "./home-workflow";

afterEach(() => {
  resetAIProvidersForTests();
  resetTaskConfigurationForTests();
});

test("new prospect gallery directions vary and account for the available images", () => {
  const prospects = Array.from(
    { length: 30 },
    (_, index) => `prospect-${index}`,
  );

  const layouts = new Set(
    prospects.map((id) => galleryDirection(id, "home", 6)),
  );

  assert.deepEqual(layouts, new Set(["grid", "masonry", "carousel"]));
  for (const id of prospects) {
    const home = galleryDirection(id, "home", 6);
    assert.equal(home, galleryDirection(id, "home", 6));
    assert.notEqual(home, galleryDirection(id, "booking", 6));
    assert.notEqual(galleryDirection(id, "home", 3), "masonry");
    assert.equal(galleryDirection(id, "home", 1), undefined);
  }

  assert.match(galleryDirectionPrompt("carousel"), /Carousel.*navigation/);
  assert.match(galleryDirectionPrompt("masonry"), /staggered columns/);
  assert.match(galleryDirectionPrompt("carousel"), /additional instruction/);
});

test("curated home patterns provide compact editable builder blocks", async () => {
  const adapter = createPageBuilderAIAdapter({ builder: "page" });
  const document = {
    id: "root",
    type: "PageLayout",
    data: { children: [] },
  } as unknown as TEditorConfiguration;

  for (const query of ["hero", "service", "image", "booking"]) {
    const result = searchHomePatterns(query);
    assert.ok(result.patterns.length);
    assert.ok(JSON.stringify(result).length <= 8000);
    for (const pattern of result.patterns) {
      const checked = await adapter.validateOperations({
        document,
        operations: [
          {
            type: "add-block",
            value: {
              parentBlockId: "root",
              index: "last",
              block: pattern.block,
            },
          },
        ] as any,
      });

      assert.equal(checked.valid, true, JSON.stringify(checked));
    }
  }

  assert.ok(
    new Set(
      Array.from({ length: 30 }, (_, index) =>
        homeStyleDirection(`prospect-${index}`),
      ),
    ).size > 1,
  );
});

test("home workflow plans, reviews and corrects before accepting a draft", async () => {
  let reviews = 0;
  let proposals = 0;
  const phases: string[] = [];
  registerAIProvider(
    new MockAIProvider((input) => {
      const system =
        input.messages.find((message) => message.role === "system")?.content ??
        "";

      if (system.startsWith("You are an art director")) {
        return {
          text: JSON.stringify({
            direction: "Bold",
            typography: "Brand fonts",
            hero: "Split",
            imageTreatment: "None",
            sections: [
              { purpose: "Introduce", layout: "Split", content: "Services" },
            ],
          }),
        };
      }

      if (system.startsWith("Review this demo home page")) {
        reviews++;
        return {
          text: JSON.stringify({
            issues:
              reviews === 1
                ? [
                    {
                      severity: "blocking",
                      description: "Remove invented claims",
                    },
                  ]
                : [],
          }),
        };
      }

      proposals++;
      return {
        text: "Updated",
        toolCalls: [
          {
            id: `proposal-${proposals}`,
            name: "proposeDocumentOperations",
            arguments: {
              summary: "Update heading",
              operations: [
                {
                  type: "set-block-data",
                  value: {
                    blockId: "greeting",
                    data: {
                      props: { text: proposals === 1 ? "Draft" : "Corrected" },
                    },
                  },
                },
              ],
            },
          },
        ],
      };
    }),
  );

  for (const task of [
    "intent_classification",
    "document_planning",
    "document_generation",
    "document_editing",
    "copywriting",
  ] as const) {
    setTaskConfiguration(task, { provider: "mock", model: "mock-model" });
  }

  const document = {
    id: "root",
    type: "PageLayout",
    data: {
      children: [
        {
          id: "greeting",
          type: "InlineText",
          data: { props: { text: "Hello" } },
        },
      ],
    },
  } as unknown as TEditorConfiguration;

  const result = await generateProspectDemoPage({
    document,
    brief: {
      businessName: "Example",
      industry: "hair-salon",
      services: [{ name: "Cut" }],
    },
    page: "home",
    homeWorkflow: true,
    newProspectId: "example",
    providerId: "mock",
    onHomePhase: (phase) => phases.push(phase),
  });

  assert.match(JSON.stringify(result), /Corrected/);
  assert.equal(reviews, 2);
  assert.equal(proposals, 2);
  assert.deepEqual(phases, [
    "plan.started",
    "plan.completed",
    "review.started",
    "review.completed",
    "correction.started",
    "correction.completed",
    "review.started",
    "review.completed",
  ]);
});

test("quality review fails rather than accepting invalid structured output", async () => {
  let attempts = 0;
  registerAIProvider(
    new MockAIProvider(() => {
      attempts++;
      return { text: "Not JSON" };
    }),
  );

  setTaskConfiguration("copywriting", {
    provider: "mock",
    model: "mock-model",
  });

  await assert.rejects(
    reviewHomePage({
      document: {},
      brief: {
        businessName: "Example",
        industry: "hair-salon",
        services: [{ name: "Cut" }],
      },
      images: [],
      providerId: "mock",
    }),
    /quality review did not return valid structured output/,
  );

  assert.equal(attempts, 2);
});

test("planning submits a schema-backed result and retries with validation feedback", async () => {
  let calls = 0;
  registerAIProvider(
    new MockAIProvider((input) => {
      calls++;
      const tool = input.tools?.find(
        (entry) => entry.name === "submit_home_plan",
      );

      assert.ok(tool);
      assert.ok(tool.inputSchema.properties);
      const valid = {
        direction: "Bold",
        typography: "Brand",
        hero: "Split",
        imageTreatment: "x".repeat(1000),
        sections: [{ purpose: "Intro", layout: "Split", content: "Services" }],
      };

      if (calls === 1) {
        return {
          text: "",
          toolCalls: [
            {
              id: "first",
              name: tool.name,
              arguments: {
                ...valid,
                sections: [{ purpose: "Intro", layout: "Split" }],
              },
            },
          ],
        };
      }

      assert.match(input.messages.at(-1)!.content, /sections\.0\.content/);
      return {
        text: "",
        toolCalls: [{ id: "second", name: tool.name, arguments: valid }],
      };
    }),
  );

  setTaskConfiguration("document_planning", {
    provider: "mock",
    model: "mock-model",
  });

  const plan = await planHomePage({
    brief: {
      businessName: "Example",
      industry: "hair-salon",
      services: [{ name: "Cut" }],
    },
    images: [],
    isNew: true,
    providerId: "mock",
  });

  assert.equal(plan.sections[0].content, "Services");
  assert.equal(plan.imageTreatment.length, 1000);
  assert.equal(calls, 2);
});

test("quality review accounts for the logo in the separate site header", async () => {
  registerAIProvider(
    new MockAIProvider((input) => {
      assert.equal(input.tools?.[0].name, "submit_home_review");
      const system = input.messages.find(
        (message) => message.role === "system",
      )!.content;

      assert.match(system, /header already displays that logo/);
      assert.match(
        system,
        /unless a separate placement was explicitly requested/,
      );

      const details = JSON.parse(
        input.messages.find((message) => message.role === "user")!.content,
      );

      assert.equal(details.brief.logoUrl, "https://example.test/logo.png");
      return {
        text: "",
        toolCalls: [
          {
            id: "review",
            name: "submit_home_review",
            arguments: { issues: [] },
          },
        ],
      };
    }),
  );

  setTaskConfiguration("copywriting", {
    provider: "mock",
    model: "mock-model",
  });

  const review = await reviewHomePage({
    document: {},
    brief: {
      businessName: "Example",
      industry: "hair-salon",
      logoUrl: "https://example.test/logo.png",
      services: [{ name: "Cut" }],
    },
    images: [],
    instruction: "Use the saved logo",
    providerId: "mock",
  });

  assert.deepEqual(review.issues, []);
});

test("rejects a response without a valid proposal and leaves the original document intact", async () => {
  registerAIProvider(new MockAIProvider(() => ({ text: "Done" })));
  for (const task of [
    "intent_classification",
    "document_generation",
    "document_editing",
    "copywriting",
  ] as const) {
    setTaskConfiguration(task, { provider: "mock", model: "mock-model" });
  }

  const document = {
    id: "root",
    type: "PageLayout",
    data: { children: [] },
  } as unknown as TEditorConfiguration;

  const original = structuredClone(document);
  await assert.rejects(
    generateProspectDemoPage({
      document,
      brief: {
        businessName: "Example",
        industry: "hair-salon",
        services: [{ name: "Cut" }],
      },
      page: "home",
      providerId: "mock",
    }),
    /Could not generate the home page:.*conversation /,
  );

  assert.deepEqual(document, original);
});

test("requires page operations when the model first proposes settings only", async () => {
  let calls = 0;
  registerAIProvider(
    new MockAIProvider(() => {
      calls++;
      if (calls === 1) {
        return {
          text: "Settings updated",
          toolCalls: [
            {
              id: "settings",
              name: "proposeDocumentSettings",
              arguments: {
                summary: "Set title",
                settings: { title: "Example", slug: "example" },
              },
            },
          ],
        };
      }

      return {
        text: "Updated the page",
        toolCalls: [
          {
            id: "proposal",
            name: "proposeDocumentOperations",
            arguments: {
              summary: "Update heading",
              operations: [
                {
                  type: "set-block-data",
                  value: {
                    blockId: "greeting",
                    data: { props: { text: "Welcome to Example" } },
                  },
                },
              ],
            },
          },
        ],
      };
    }),
  );

  for (const task of [
    "intent_classification",
    "document_generation",
    "document_editing",
    "copywriting",
  ] as const) {
    setTaskConfiguration(task, { provider: "mock", model: "mock-model" });
  }

  const document = {
    id: "root",
    type: "PageLayout",
    data: {
      children: [
        {
          id: "greeting",
          type: "InlineText",
          data: { props: { text: "Hello" } },
        },
      ],
    },
  } as unknown as TEditorConfiguration;

  const result = await generateProspectDemoPage({
    document,
    brief: {
      businessName: "Example",
      industry: "hair-salon",
      services: [{ name: "Cut" }],
    },
    page: "home",
    providerId: "mock",
  });

  assert.equal(calls, 2);
  assert.match(JSON.stringify(result), /Welcome to Example/);
});

test("applies a valid AI proposal to a copy of the supplied page", async () => {
  let calls = 0;
  const steps: string[] = [];
  const responses: {
    status: string;
    operationCount: number;
    conversationId: string;
  }[] = [];

  registerAIProvider(
    new MockAIProvider(() => {
      calls++;
      return {
        text: "Updated the heading",
        toolCalls: [
          {
            id: "proposal",
            name: "proposeDocumentOperations",
            arguments: {
              summary: "Personalize heading",
              operations: [
                {
                  type: "set-block-data",
                  value: {
                    blockId: "greeting",
                    data: { props: { text: "Welcome to Example" } },
                  },
                },
              ],
            },
          },
        ],
      };
    }),
  );

  for (const task of [
    "intent_classification",
    "document_generation",
    "document_editing",
    "copywriting",
  ] as const) {
    setTaskConfiguration(task, { provider: "mock", model: "mock-model" });
  }

  const document = {
    id: "root",
    type: "PageLayout",
    data: {
      children: [
        {
          id: "greeting",
          type: "InlineText",
          data: { props: { text: "Hello" } },
        },
      ],
    },
  } as unknown as TEditorConfiguration;

  const result = await generateProspectDemoPage({
    document,
    brief: {
      businessName: "Example",
      industry: "hair-salon",
      services: [{ name: "Cut" }],
    },
    page: "home",
    providerId: "mock",
    onToolStep: (event) => steps.push(`${event.tool}:${event.phase}`),
    onResponse: (response) => responses.push(response),
  });

  assert.match(JSON.stringify(result), /Welcome to Example/);
  assert.doesNotMatch(JSON.stringify(document), /Welcome to Example/);
  assert.equal(calls, 1);
  assert.deepEqual(steps, [
    "proposeDocumentOperations:start",
    "proposeDocumentOperations:done",
  ]);

  assert.equal(responses[0]?.status, "completed");
  assert.equal(responses[0]?.operationCount, 1);
  assert.ok(responses[0]?.conversationId);
  assert.doesNotMatch(
    JSON.stringify({ steps, responses }),
    /Welcome to Example/,
  );
});

test("AI can position the booking block and generated images get lightboxes", async () => {
  registerAIProvider(
    new MockAIProvider(() => ({
      text: "Moved the booking form",
      toolCalls: [
        {
          id: "proposal",
          name: "proposeDocumentOperations",
          arguments: {
            summary: "Place booking form after the introduction",
            operations: [
              {
                type: "move-block",
                value: {
                  blockId: "demo-booking-form",
                  parentBlockId: "root",
                  index: "last",
                },
              },
            ],
          },
        },
      ],
    })),
  );

  for (const task of [
    "intent_classification",
    "document_generation",
    "document_editing",
    "copywriting",
  ] as const) {
    setTaskConfiguration(task, { provider: "mock", model: "mock-model" });
  }

  const document = {
    id: "root",
    type: "PageLayout",
    data: {
      children: [
        {
          id: "intro",
          type: "InlineText",
          data: { props: { text: "Welcome" } },
        },
        {
          id: "photo",
          type: "Image",
          data: { props: { src: "https://example.test/photo.jpg" } },
        },
      ],
    },
  } as unknown as TEditorConfiguration;

  const result = await generateProspectDemoPage({
    document,
    brief: {
      businessName: "Example",
      industry: "hair-salon",
      services: [{ name: "Cut" }],
    },
    page: "booking",
    providerId: "mock",
  });

  const children = (result.data as { children: { id: string; type: string }[] })
    .children;

  assert.deepEqual(
    children.map((child) => child.id),
    ["intro", "photo-lightbox", "demo-booking-form"],
  );

  assert.equal(children[1].type, "Lightbox");
  assert.equal(children[2].type, "BookingModern");
  assert.equal((document.data as { children: unknown[] }).children.length, 2);
});

test("rejects booking proposals that remove the booking form", async () => {
  registerAIProvider(
    new MockAIProvider(() => ({
      text: "Removed the form",
      toolCalls: [
        {
          id: "proposal",
          name: "proposeDocumentOperations",
          arguments: {
            summary: "Remove form",
            operations: [
              { type: "delete-block", value: { blockId: "demo-booking-form" } },
            ],
          },
        },
      ],
    })),
  );

  for (const task of [
    "intent_classification",
    "document_generation",
    "document_editing",
    "copywriting",
  ] as const) {
    setTaskConfiguration(task, { provider: "mock", model: "mock-model" });
  }

  const document = {
    id: "root",
    type: "PageLayout",
    data: {
      children: [
        {
          id: "intro",
          type: "InlineText",
          data: { props: { text: "Welcome" } },
        },
      ],
    },
  } as unknown as TEditorConfiguration;

  await assert.rejects(
    generateProspectDemoPage({
      document,
      brief: {
        businessName: "Example",
        industry: "hair-salon",
        services: [{ name: "Cut" }],
      },
      page: "booking",
      providerId: "mock",
    }),
    /retain exactly one booking form/,
  );
});
