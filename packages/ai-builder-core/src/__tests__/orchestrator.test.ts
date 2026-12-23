import {
  MockAIProvider,
  registerAIProvider,
  resetAIProvidersForTests,
  resetTaskConfigurationForTests,
  resetUsageTrackerForTests,
  setTaskConfiguration,
  setUsageTracker,
} from "@hacado/ai-core";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import * as z from "zod";
import { createRegistryAdapter } from "../adapters";
import { computeDocumentRevision } from "../operations/revision";
import { runBuilderAIOrchestrator } from "../orchestration/orchestrator";

const textSchema = z.object({
  props: z.object({
    text: z.string(),
  }),
});

describe("orchestrator", () => {
  beforeEach(() => {
    resetAIProvidersForTests();
    resetTaskConfigurationForTests();
    resetUsageTrackerForTests();
    setTaskConfiguration("document_editing", {
      provider: "mock",
      model: "mock-model",
    });

    setTaskConfiguration("copywriting", {
      provider: "mock",
      model: "mock-model",
    });
  });

  it("pauses every editor for specialist clarification and skips later mutations", async () => {
    for (const builder of ["page", "email", "text-message"] as const) {
      let modelCalls = 0;
      const question = {
        question: "Please provide a screenshot URL",
        reason: "Reference site blocked inspection",
        required: true,
        kind: "clarification",
        input: { kind: "text", name: "screenshotUrl", label: "Screenshot URL" },
      };

      registerAIProvider(
        new MockAIProvider(async () => {
          modelCalls += 1;
          return {
            text: "Inspecting reference",
            toolCalls: [
              { id: "inspect", name: "avo_runAgent", arguments: {} },
              {
                id: "mutate",
                name: "proposeDocumentSettings",
                arguments: { settings: { name: "Should not apply" } },
              },
            ],
          };
        }),
      );

      const document = {
        id: "root",
        type: "PageLayout",
        data: { children: [] },
      } as any;

      const revision = computeDocumentRevision(document);
      const adapter = createRegistryAdapter({
        builder,
        blocks: [
          {
            type: "PageLayout",
            displayName: "Page",
            category: "layout",
            schema: z.object({ children: z.array(z.any()) }),
          },
        ],
      });

      const response = await runBuilderAIOrchestrator(
        {
          builder,
          document,
          documentRevision: revision,
          selection: {
            builder,
            documentRevision: revision,
            selectionType: "document",
            selectedBlockIds: [],
            selectedBlockTypes: [],
          },
          message: "Rewrite this text to say Welcome",
        },
        {
          adapter,
          organizationId: "org-1",
          providerId: "mock",
          services: {
            connectedAppsService: { invokeAppsByScope: async () => {} },
          } as any,
          extraJobTools: [
            {
              definition: {
                name: "avo_runAgent",
                description: "Inspect reference",
                inputSchema: { type: "object", properties: {} },
              },
              execute: async () => ({
                status: "waiting_for_user",
                askUser: question,
              }),
            },
          ],
        },
      );

      assert.equal(response.status, "waiting_for_user", builder);
      assert.equal(response.askUser?.question, question.question, builder);
      assert.equal(response.settingsProposal, undefined, builder);
      assert.equal(response.proposal, undefined, builder);
      assert.equal(modelCalls, 1, builder);
    }
  });

  it("runs tool loop and returns validated proposal", async () => {
    const events: unknown[] = [];
    setUsageTracker({
      track(event) {
        events.push(event);
      },
    });

    const document = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          {
            id: "text-1",
            type: "Text",
            data: { props: { text: "Hello" } },
          },
        ],
      },
    } as any;

    registerAIProvider(
      new MockAIProvider(async () => ({
        text: "Updated the text block.",
        toolCalls: [
          {
            id: "call-1",
            name: "proposeDocumentOperations",
            arguments: {
              summary: "Rewrite greeting",
              operations: [
                {
                  type: "set-block-data",
                  value: {
                    blockId: "text-1",
                    data: { props: { text: "Welcome" } },
                  },
                },
              ],
            },
          },
        ],
      })),
    );

    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "Page",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          tags: ["text"],
          schema: textSchema,
        },
      ],
    });

    const revision = computeDocumentRevision(document);
    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "block",
          selectedBlockIds: ["text-1"],
          selectedBlockTypes: ["Text"],
        },
        message: "Rewrite this text to say Welcome",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
      },
    );

    assert.equal(response.proposal?.operations.length, 1);
    assert.equal(response.provider, "mock");
    assert.equal(events.length, 1);
  });

  it("returns a valid proposal after advisory quality retries, but blocks required issues", async () => {
    const document = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          { id: "text-1", type: "Text", data: { props: { text: "Hello" } } },
        ],
      },
    } as any;

    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "Page",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          schema: textSchema,
        },
      ],
    });

    const revision = computeDocumentRevision(document);
    for (const blocking of [false, true]) {
      resetAIProvidersForTests();
      let calls = 0;
      let sawSpecificQualityFeedback = false;
      registerAIProvider(
        new MockAIProvider(async (input) => {
          calls += 1;
          if (
            JSON.stringify(input.messages).includes(
              "Quality issue to fix: plain_layout",
            )
          ) {
            sawSpecificQualityFeedback = true;
          }

          return {
            text: "Updated the text.",
            toolCalls: [
              {
                id: `call-${calls}`,
                name: "proposeDocumentOperations",
                arguments: {
                  summary: "Rewrite greeting",
                  operations: [
                    {
                      type: "set-block-data",
                      value: {
                        blockId: "text-1",
                        data: { props: { text: "Welcome" } },
                      },
                    },
                  ],
                },
              },
            ],
          };
        }),
      );

      const response = await runBuilderAIOrchestrator(
        {
          builder: "page",
          document,
          documentRevision: revision,
          selection: {
            builder: "page",
            documentRevision: revision,
            selectionType: "block",
            selectedBlockIds: ["text-1"],
            selectedBlockTypes: ["Text"],
          },
          message: "Rewrite this text to say Welcome",
        },
        {
          adapter,
          organizationId: "org-1",
          providerId: "mock",
          maxToolIterations: 4,
          qualityGate: {
            needsFix: () => true,
            blocksProposal: () => blocking,
            getIssue: () => "plain_layout",
            getDiagnostics: () => ({ issues: ["plain_layout"] }),
            nudge: "Improve the layout",
          },
        },
      );

      assert.ok(calls >= 3);
      assert.equal(sawSpecificQualityFeedback, true);
      assert.equal(response.status, blocking ? "failed" : "completed");
      assert.equal(Boolean(response.proposal), !blocking);
    }
  });

  it("nudges and refuses false Done without a proposal", async () => {
    let generateCalls = 0;
    registerAIProvider(
      new MockAIProvider(async () => {
        generateCalls += 1;
        return { text: "Done.", toolCalls: [] };
      }),
    );

    const document = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          {
            id: "text-1",
            type: "Text",
            data: { props: { text: "Hello" } },
          },
        ],
      },
    } as any;

    const revision = computeDocumentRevision(document);
    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "Page",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          tags: ["text"],
          schema: textSchema,
        },
      ],
    });

    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "document",
          selectedBlockIds: [],
          selectedBlockTypes: [],
        },
        message: "Add an addons section similar to our services",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
        maxToolIterations: 4,
        maxCorrections: 1,
      },
    );

    assert.equal(response.proposal, undefined);
    assert.match(response.text, /couldn't produce valid document changes/i);
    assert.ok(generateCalls >= 2);
  });

  it("nudges after discovery-only turns without a proposal", async () => {
    let generateCalls = 0;
    registerAIProvider(
      new MockAIProvider(async () => {
        generateCalls += 1;

        if (generateCalls === 1) {
          return {
            text: "Looking at the document structure.",
            toolCalls: [
              {
                id: "call-structure",
                name: "getDocumentStructure",
                arguments: {},
              },
            ],
          };
        }

        return { text: "Still inspecting.", toolCalls: [] };
      }),
    );

    const document = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          {
            id: "text-1",
            type: "Text",
            data: { props: { text: "Hello" } },
          },
        ],
      },
    } as any;

    const revision = computeDocumentRevision(document);
    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "Page",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          tags: ["text"],
          schema: textSchema,
        },
      ],
    });

    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "document",
          selectedBlockIds: [],
          selectedBlockTypes: [],
        },
        message: "Add an addons section similar to our services",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
        maxToolIterations: 4,
        maxCorrections: 1,
      },
    );

    assert.equal(response.proposal, undefined);
    assert.match(response.text, /couldn't produce valid document changes/i);
    assert.ok(generateCalls >= 2);
  });

  it("pauses on askUser after discovery and does not nudge propose", async () => {
    let generateCalls = 0;
    registerAIProvider(
      new MockAIProvider(async () => {
        generateCalls += 1;

        if (generateCalls === 1) {
          return {
            text: "Checking available popup options.",
            toolCalls: [
              {
                id: "call-structure",
                name: "getDocumentStructure",
                arguments: {},
              },
            ],
          };
        }

        return {
          text: "I need the vacation dates before adding the notice.",
          toolCalls: [
            {
              id: "call-ask",
              name: "platform_askUser",
              arguments: {
                question:
                  "What are the exact start and end dates of your vacation, including the year?",
                reason: "Vacation dates are not in the business profile.",
                required: true,
                kind: "clarification",
              },
            },
          ],
        };
      }),
    );

    const document = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          {
            id: "text-1",
            type: "Text",
            data: { props: { text: "Hello" } },
          },
        ],
      },
    } as any;

    const revision = computeDocumentRevision(document);
    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "Page",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          tags: ["text"],
          schema: textSchema,
        },
      ],
    });

    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "document",
          selectedBlockIds: [],
          selectedBlockTypes: [],
        },
        message: "Add a Christmas vacation popup",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
        maxToolIterations: 4,
        maxCorrections: 1,
      },
    );

    assert.equal(response.status, "waiting_for_user");
    assert.equal(response.proposal, undefined);
    assert.equal(
      response.askUser?.question,
      "What are the exact start and end dates of your vacation, including the year?",
    );

    assert.equal(generateCalls, 2);
  });

  it("ignores propose tools in the same turn as askUser", async () => {
    registerAIProvider(
      new MockAIProvider(async () => ({
        text: "Need a color first.",
        toolCalls: [
          {
            id: "call-ask",
            name: "platform_askUser",
            arguments: {
              question: "Which primary color should I use?",
              reason: "No brand color was specified.",
              required: true,
              kind: "clarification",
              options: [
                { label: "Blush", value: "blush" },
                { label: "Navy", value: "navy" },
              ],
            },
          },
          {
            id: "call-propose",
            name: "proposeDocumentOperations",
            arguments: {
              summary: "Update text",
              operations: [
                {
                  type: "set-block-data",
                  value: {
                    blockId: "text-1",
                    data: { props: { text: "Welcome" } },
                  },
                },
              ],
            },
          },
        ],
      })),
    );

    const document = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          {
            id: "text-1",
            type: "Text",
            data: { props: { text: "Hello" } },
          },
        ],
      },
    } as any;

    const revision = computeDocumentRevision(document);
    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "Page",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          tags: ["text"],
          schema: textSchema,
        },
      ],
    });

    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "document",
          selectedBlockIds: [],
          selectedBlockTypes: [],
        },
        message: "Change the primary color",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
        maxToolIterations: 4,
        maxCorrections: 1,
      },
    );

    assert.equal(response.status, "waiting_for_user");
    assert.equal(response.proposal, undefined);
    assert.equal(response.askUser?.kind, "clarification");
    assert.equal(response.askUser?.options?.length, 2);
  });

  it("emits stream text-delta and tool step events via onEvent", async () => {
    const streamEvents: Array<{ type: string; tool?: string; phase?: string }> =
      [];

    registerAIProvider(
      new MockAIProvider(async () => ({
        text: "Updated the text block.",
        toolCalls: [
          {
            id: "call-1",
            name: "proposeDocumentOperations",
            arguments: {
              summary: "Rewrite greeting",
              operations: [
                {
                  type: "set-block-data",
                  value: {
                    blockId: "text-1",
                    data: { props: { text: "Welcome" } },
                  },
                },
              ],
            },
          },
        ],
      })),
    );

    const document = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          {
            id: "text-1",
            type: "Text",
            data: { props: { text: "Hello" } },
          },
        ],
      },
    } as any;

    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "Page",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          tags: ["text"],
          schema: textSchema,
        },
      ],
    });

    const revision = computeDocumentRevision(document);
    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "block",
          selectedBlockIds: ["text-1"],
          selectedBlockTypes: ["Text"],
        },
        message: "Rewrite this text to say Welcome",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
        onEvent: (event) => {
          if (event.type === "text-delta") {
            streamEvents.push({ type: "text-delta" });
          } else if (event.type === "step") {
            streamEvents.push({
              type: "step",
              tool: event.tool,
              phase: event.phase,
            });
          }
        },
      },
    );

    assert.equal(response.proposal?.operations.length, 1);
    assert.ok(streamEvents.some((event) => event.type === "text-delta"));
    assert.ok(
      streamEvents.some(
        (event) =>
          event.type === "step" &&
          event.tool === "proposeDocumentOperations" &&
          event.phase === "start",
      ),
    );

    assert.ok(
      streamEvents.some(
        (event) =>
          event.type === "step" &&
          event.tool === "proposeDocumentOperations" &&
          event.phase === "done",
      ),
    );
  });

  it("refuses clear off-topic messages before the main tool loop", async () => {
    let generateCalls = 0;
    registerAIProvider(
      new MockAIProvider(async () => {
        generateCalls += 1;
        return { text: "should not run", toolCalls: [] };
      }),
    );

    const document = {
      id: "root",
      type: "PageLayout",
      data: { children: [] },
    } as any;

    const revision = computeDocumentRevision(document);
    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "Page",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
      ],
    });

    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "document",
          selectedBlockIds: [],
          selectedBlockTypes: [],
        },
        message: "What's the weather in Paris today?",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
      },
    );

    assert.match(response.text, /builder document/i);
    assert.equal(response.proposal, undefined);
    assert.equal(generateCalls, 0);
  });

  it("feeds structured Zod paths and messages back to AI so it can self-correct a Popup", async () => {
    const popupSchema = z.object({
      props: z.object({
        show: z.enum(["always", "one-time", "on-click"]),
        overlay: z.enum(["blur", "default"]),
        title: z.object({ children: z.array(z.any()).max(1) }),
        content: z.object({ children: z.array(z.any()) }),
      }),
    });

    const receivedToolMessages: string[] = [];
    let callCount = 0;

    registerAIProvider(
      new MockAIProvider(async (input) => {
        callCount += 1;

        for (const msg of input.messages) {
          if (msg.role === "tool" && msg.name === "proposeDocumentOperations") {
            receivedToolMessages.push(msg.content);
          }
        }

        if (callCount === 1) {
          return {
            text: "",
            toolCalls: [
              {
                id: "call-bad-popup",
                name: "proposeDocumentOperations",
                arguments: {
                  summary: "Add holiday notice popup",
                  operations: [
                    {
                      type: "add-block",
                      value: {
                        parentBlockId: "root",
                        index: "last",
                        block: {
                          id: "popup-holiday",
                          type: "Popup",
                          data: {
                            props: {
                              show: "once",
                              overlay: "dark",
                              title: "Holiday Notice",
                              content: { children: [] },
                            },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            ],
          };
        }

        return {
          text: "Added a holiday notice popup to the booking page.",
          toolCalls: [
            {
              id: "call-good-popup",
              name: "proposeDocumentOperations",
              arguments: {
                summary: "Add holiday notice popup",
                operations: [
                  {
                    type: "add-block",
                    value: {
                      parentBlockId: "root",
                      index: "last",
                      block: {
                        id: "popup-holiday",
                        type: "Popup",
                        data: {
                          props: {
                            show: "one-time",
                            overlay: "blur",
                            title: { children: [] },
                            content: { children: [] },
                          },
                        },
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

    const document = {
      id: "root",
      type: "PageLayout",
      data: { children: [] },
    } as any;

    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "PageLayout",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Popup",
          displayName: "Popup",
          category: "layout",
          schema: popupSchema,
          allowedIn: { type: ["PageLayout"] },
        },
      ],
    });

    const revision = computeDocumentRevision(document);
    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "document",
          selectedBlockIds: [],
          selectedBlockTypes: [],
        },
        message: "Add popup to booking page with holiday notice",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
        maxToolIterations: 4,
        maxCorrections: 2,
      },
    );

    assert.equal(response.status, "completed");
    assert.equal(response.proposal?.operations.length, 1);
    assert.ok(receivedToolMessages.length >= 1);

    const parsedToolError = JSON.parse(receivedToolMessages[0]!);
    assert.equal(parsedToolError.validation.valid, false);
    assert.ok(
      parsedToolError.errors.some(
        (e: { path: string; blockType?: string; message: string }) =>
          e.path.endsWith(".props.show") &&
          e.blockType === "Popup" &&
          e.message.includes("one-time"),
      ),
    );

    assert.ok(
      parsedToolError.errors.some((e: { path: string }) =>
        e.path.endsWith(".props.title"),
      ),
    );
  });

  it("preserves Zod validation errors on final failure instead of generic missing proposal text", async () => {
    let callCount = 0;

    registerAIProvider(
      new MockAIProvider(async () => {
        callCount += 1;

        if (callCount === 1) {
          return {
            text: "",
            toolCalls: [
              {
                id: "call-invalid",
                name: "proposeDocumentOperations",
                arguments: {
                  summary: "Bad update",
                  operations: [
                    {
                      type: "set-block-data",
                      value: {
                        blockId: "text-1",
                        data: { props: { text: 123 } },
                      },
                    },
                  ],
                },
              },
            ],
          };
        }

        // Retry turn gives up without calling proposeDocumentOperations
        return { text: "Sorry, I could not fix it.", toolCalls: [] };
      }),
    );

    const document = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          {
            id: "text-1",
            type: "Text",
            data: { props: { text: "Hello" } },
          },
        ],
      },
    } as any;

    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "PageLayout",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          schema: textSchema,
        },
      ],
    });

    const revision = computeDocumentRevision(document);
    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "document",
          selectedBlockIds: [],
          selectedBlockTypes: [],
        },
        message: "Update the text block",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
        maxToolIterations: 2,
        maxCorrections: 1,
      },
    );

    assert.equal(response.status, "failed");
    assert.equal(response.proposal, undefined);
    assert.ok(response.validationIssues?.length);
    assert.ok(
      response.validationIssues?.some(
        (i) => i.path.includes("props.text") && i.blockType === "Text",
      ),
    );

    assert.match(response.text, /props\.text/);
    assert.doesNotMatch(
      response.text,
      /couldn't produce valid document changes/i,
    );
  });

  it("escalates to fallback model when validation fails on primary model", async () => {
    setTaskConfiguration("document_editing", {
      provider: "mock",
      model: "primary-model",
      fallback: {
        provider: "mock",
        model: "fallback-model",
      },
    });

    const modelsUsed: string[] = [];

    registerAIProvider(
      new MockAIProvider(async (input) => {
        modelsUsed.push(input.model);

        if (input.model === "primary-model") {
          return {
            text: "",
            toolCalls: [
              {
                id: `call-bad-${modelsUsed.length}`,
                name: "proposeDocumentOperations",
                arguments: {
                  summary: "Bad update",
                  operations: [
                    {
                      type: "set-block-data",
                      value: {
                        blockId: "text-1",
                        data: { props: { text: 999 } },
                      },
                    },
                  ],
                },
              },
            ],
          };
        }

        return {
          text: "Updated the text block.",
          toolCalls: [
            {
              id: "call-good",
              name: "proposeDocumentOperations",
              arguments: {
                summary: "Update greeting",
                operations: [
                  {
                    type: "set-block-data",
                    value: {
                      blockId: "text-1",
                      data: { props: { text: "Holiday Hours" } },
                    },
                  },
                ],
              },
            },
          ],
        };
      }),
    );

    const document = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          {
            id: "text-1",
            type: "Text",
            data: { props: { text: "Hello" } },
          },
        ],
      },
    } as any;

    const adapter = createRegistryAdapter({
      builder: "page",
      blocks: [
        {
          type: "PageLayout",
          displayName: "PageLayout",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          schema: textSchema,
        },
      ],
    });

    const revision = computeDocumentRevision(document);
    const response = await runBuilderAIOrchestrator(
      {
        builder: "page",
        document,
        documentRevision: revision,
        selection: {
          builder: "page",
          documentRevision: revision,
          selectionType: "document",
          selectedBlockIds: [],
          selectedBlockTypes: [],
        },
        message: "Update the text to Holiday Hours",
      },
      {
        adapter,
        organizationId: "org-1",
        providerId: "mock",
        maxToolIterations: 1,
        maxCorrections: 2,
      },
    );

    assert.equal(response.status, "completed");
    assert.equal(response.model, "fallback-model");
    assert.ok(modelsUsed.includes("primary-model"));
    assert.ok(modelsUsed.includes("fallback-model"));
    assert.equal(response.proposal?.operations.length, 1);
  });
});
