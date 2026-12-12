import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as z from "zod";
import { applyDocumentProposal } from "../operations/apply";
import { normalizeEditorOperations } from "../operations/normalize";
import { computeDocumentRevision } from "../operations/revision";
import { validateOperationsAgainstDocument } from "../operations/validate";

const textSchema = z.object({
  props: z.object({
    text: z.string(),
  }),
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

describe("operations", () => {
  it("computes stable document revisions", () => {
    const a = computeDocumentRevision(document);
    const b = computeDocumentRevision(document);
    assert.equal(a, b);
  });

  it("rejects invalid set-block-data", () => {
    const result = validateOperationsAgainstDocument({
      document,
      schemas: {
        PageLayout: z.object({ children: z.array(z.any()) }),
        Text: textSchema,
      },
      operations: [
        {
          type: "set-block-data",
          value: {
            blockId: "text-1",
            data: { props: { text: 123 } },
          },
        },
      ],
    });

    assert.equal(result.valid, false);
  });

  it("accepts valid set-block-data", () => {
    const result = validateOperationsAgainstDocument({
      document,
      schemas: {
        PageLayout: z.object({ children: z.array(z.any()) }),
        Text: textSchema,
      },
      operations: [
        {
          type: "set-block-data",
          value: {
            blockId: "text-1",
            data: { props: { text: "Updated" } },
          },
        },
      ],
    });

    assert.equal(result.valid, true);
  });

  it("rejects stale revisions on apply", () => {
    const dispatched: unknown[] = [];
    const result = applyDocumentProposal({
      document,
      expectedRevision: "stale",
      operations: [
        {
          type: "set-block-data",
          value: {
            blockId: "text-1",
            data: { props: { text: "Updated" } },
          },
        },
      ],
      dispatch: (entry) => dispatched.push(entry),
    });

    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.reason, "stale_revision");
    }

    assert.equal(dispatched.length, 0);
  });

  it("normalizes updateBlock aliases to set-block-data", () => {
    const result = normalizeEditorOperations([
      {
        type: "updateBlock",
        blockId: "text-1",
        data: { props: { text: "Expanded" } },
      },
    ]);

    assert.deepEqual(result.issues, []);
    assert.deepEqual(result.operations, [
      {
        type: "set-block-data",
        value: {
          blockId: "text-1",
          data: { props: { text: "Expanded" } },
        },
      },
    ]);
  });

  it("assigns ids when add-block omits them", () => {
    const result = normalizeEditorOperations([
      {
        type: "add-block",
        value: {
          parentBlockId: "root",
          index: 0,
          block: {
            type: "Text",
            data: {
              props: {
                value: [{ type: "p", children: [{ text: "Hello" }] }],
              },
            },
          },
        },
      },
    ]);

    assert.deepEqual(result.issues, []);
    assert.equal(result.operations.length, 1);
    const operation = result.operations[0];
    assert.equal(operation.type, "add-block");
    if (operation.type === "add-block") {
      assert.match(String(operation.value.block.id), /^block-/);
    }
  });

  it("rejects unknown operation types", () => {
    const result = validateOperationsAgainstDocument({
      document,
      schemas: {
        PageLayout: z.object({ children: z.array(z.any()) }),
        Text: textSchema,
      },
      operations: [{ type: "updateBlock", blockId: "text-1" } as any],
    });

    assert.equal(result.valid, false);
  });

  it("rejects Text blocks that fake titles with Plate heading nodes", () => {
    const pageTextSchema = z.object({
      props: z
        .object({
          value: z.any().optional().nullable(),
        })
        .optional()
        .nullable(),
      style: z.any().optional(),
    });

    const result = validateOperationsAgainstDocument({
      document,
      schemas: {
        PageLayout: z.object({ children: z.array(z.any()) }),
        Text: pageTextSchema,
        Container: z.object({
          props: z.object({ children: z.array(z.any()) }),
          style: z.any().optional(),
        }),
      },
      operations: [
        {
          type: "add-block",
          value: {
            parentBlockId: "root",
            index: "last",
            block: {
              id: "section-1",
              type: "Container",
              data: {
                props: {
                  children: [
                    {
                      id: "text-bad",
                      type: "Text",
                      data: {
                        props: {
                          value: [
                            {
                              type: "h2",
                              children: [{ text: "Meet our team" }],
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      ],
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.issues.some((issue) =>
        issue.message.includes("use a Heading block"),
      ),
    );
  });

  it("rejects nested invalid styles inside add-block trees", () => {
    const headingSchema = z.object({
      props: z
        .object({ children: z.array(z.any()) })
        .optional()
        .nullable(),
      style: z.object({
        fontFamily: z
          .array(z.object({ value: z.enum(["PRIMARY", "SECONDARY"]) }))
          .optional(),
      }),
    });

    const containerSchema = z.object({
      props: z.object({ children: z.array(z.any()) }),
      style: z.object({}).optional(),
    });

    const result = validateOperationsAgainstDocument({
      document,
      schemas: {
        PageLayout: z.object({ children: z.array(z.any()) }),
        Text: textSchema,
        Container: containerSchema,
        Heading: headingSchema,
      },
      operations: [
        {
          type: "add-block",
          value: {
            parentBlockId: "root",
            index: "last",
            block: {
              id: "section-1",
              type: "Container",
              data: {
                props: {
                  children: [
                    {
                      id: "heading-1",
                      type: "Heading",
                      data: {
                        props: { children: [] },
                        style: {
                          fontFamily: [{ value: "Cormorant Garamond" }],
                        },
                      },
                    },
                  ],
                },
                style: {},
              },
            },
          },
        },
      ],
    });

    assert.equal(result.valid, false);
  });

  it("applies operations when revision matches", () => {
    const dispatched: unknown[] = [];
    const revision = computeDocumentRevision(document);
    const result = applyDocumentProposal({
      document,
      expectedRevision: revision,
      operations: [
        {
          type: "set-block-data",
          value: {
            blockId: "text-1",
            data: { props: { text: "Updated" } },
          },
        },
      ],
      dispatch: (entry) => dispatched.push(entry),
    });

    assert.equal(result.ok, true);
    assert.equal(dispatched.length, 1);
  });

  it("reports detailed Zod paths, union details, and color hints for Popup slot trees", () => {
    const popupSchema = z.object({
      style: z
        .object({
          backgroundColor: z
            .array(
              z.object({
                value: z.string().regex(/^var\(--/, {
                  message: "builder.pageBuilder.styleInputs.color.unknownType",
                }),
              }),
            )
            .optional(),
        })
        .optional(),
      props: z.object({
        show: z.enum(["always", "one-time", "on-click"]),
        overlay: z.enum(["blur", "default"]),
        title: z.object({ children: z.array(z.any()).max(1) }),
        content: z.object({ children: z.array(z.any()) }),
        buttons: z.object({ children: z.array(z.any()).max(1) }),
      }),
    });

    const buttonSchema = z.object({
      props: z.discriminatedUnion("type", [
        z.object({
          type: z.literal("action"),
          action: z.enum(["close-modal"]),
          children: z.array(z.any()),
        }),
        z.object({
          type: z.literal("link"),
          href: z.string(),
          children: z.array(z.any()),
        }),
      ]),
    });

    const bodyTextSchema = z.object({
      props: z.object({
        value: z.union([z.string(), z.array(z.any())]),
      }),
    });

    const catalogByType = new Map([
      [
        "PageLayout",
        {
          type: "PageLayout",
          displayName: "PageLayout",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
      ],
      [
        "Popup",
        {
          type: "Popup",
          displayName: "Popup",
          category: "layout",
          schema: popupSchema,
          allowedIn: { type: ["PageLayout"] },
        },
      ],
      [
        "Text",
        {
          type: "Text",
          displayName: "Text",
          category: "content",
          schema: bodyTextSchema,
        },
      ],
      [
        "Button",
        {
          type: "Button",
          displayName: "Button",
          category: "content",
          schema: buttonSchema,
        },
      ],
    ]);

    const result = validateOperationsAgainstDocument({
      document,
      schemas: {
        PageLayout: z.object({ children: z.array(z.any()) }),
        Popup: popupSchema,
        Text: bodyTextSchema,
        Button: buttonSchema,
      },
      catalogByType,
      operations: [
        {
          type: "add-block",
          value: {
            parentBlockId: "root",
            index: "last",
            block: {
              id: "popup-1",
              type: "Popup",
              data: {
                style: {
                  backgroundColor: [{ value: "#ffffff" }],
                },
                props: {
                  show: "once",
                  overlay: "blur",
                  title: { children: [] },
                  content: {
                    children: [
                      {
                        id: "text-bad",
                        type: "Text",
                        data: { props: { value: 42 } },
                      },
                    ],
                  },
                  buttons: {
                    children: [
                      {
                        id: "btn-bad",
                        type: "Button",
                        data: { props: { type: "close", children: [] } },
                      },
                    ],
                  },
                },
              },
            },
          },
        },
      ],
    });

    assert.equal(result.valid, false);

    const showIssue = result.issues.find((i) => i.path.endsWith(".props.show"));
    assert.ok(showIssue);
    assert.equal(showIssue.blockType, "Popup");
    assert.equal(showIssue.blockId, "popup-1");
    assert.match(showIssue.message, /one-time/);

    const colorIssue = result.issues.find((i) =>
      i.path.includes("style.backgroundColor[0].value"),
    );

    assert.ok(colorIssue);
    assert.match(
      colorIssue.message,
      /getDesignTokens|var\(--value-card-color\)/,
    );

    const nestedTextIssue = result.issues.find(
      (i) => i.blockId === "text-bad" && i.path.endsWith(".props.value"),
    );

    assert.ok(nestedTextIssue);
    assert.equal(nestedTextIssue.blockType, "Text");
    assert.match(nestedTextIssue.message, /expected string.*expected array/i);

    const nestedButtonIssue = result.issues.find(
      (i) => i.blockId === "btn-bad" && i.path.endsWith(".props.type"),
    );

    assert.ok(nestedButtonIssue);
    assert.equal(nestedButtonIssue.blockType, "Button");
    assert.match(nestedButtonIssue.message, /discriminator/i);
  });

  it("rejects empty parentBlockId and allowedIn placement violations on add-block", () => {
    const popupSchema = z.object({
      props: z.object({ show: z.enum(["always", "one-time", "on-click"]) }),
    });

    const containerDoc = {
      id: "root",
      type: "PageLayout",
      data: {
        children: [
          {
            id: "container-1",
            type: "Container",
            data: { props: { children: [] } },
          },
        ],
      },
    } as any;

    const catalogByType = new Map([
      [
        "PageLayout",
        {
          type: "PageLayout",
          displayName: "PageLayout",
          category: "layout",
          schema: z.object({ children: z.array(z.any()) }),
        },
      ],
      [
        "Container",
        {
          type: "Container",
          displayName: "Container",
          category: "layout",
          schema: z.object({ props: z.object({ children: z.array(z.any()) }) }),
        },
      ],
      [
        "Popup",
        {
          type: "Popup",
          displayName: "Popup",
          category: "layout",
          schema: popupSchema,
          allowedIn: { type: ["PageLayout"] },
        },
      ],
    ]);

    const schemas = {
      PageLayout: z.object({ children: z.array(z.any()) }),
      Container: z.object({ props: z.object({ children: z.array(z.any()) }) }),
      Popup: popupSchema,
    };

    const emptyParent = validateOperationsAgainstDocument({
      document: containerDoc,
      schemas,
      catalogByType,
      operations: [
        {
          type: "add-block",
          value: {
            parentBlockId: "",
            index: "last",
            block: {
              id: "popup-1",
              type: "Popup",
              data: { props: { show: "one-time" } },
            },
          },
        },
      ],
    });

    assert.equal(emptyParent.valid, false);
    assert.ok(
      emptyParent.issues.some((i) => i.message.includes("parentBlockId")),
    );

    const wrongParent = validateOperationsAgainstDocument({
      document: containerDoc,
      schemas,
      catalogByType,
      operations: [
        {
          type: "add-block",
          value: {
            parentBlockId: "container-1",
            index: "last",
            block: {
              id: "popup-1",
              type: "Popup",
              data: { props: { show: "one-time" } },
            },
          },
        },
      ],
    });

    assert.equal(wrongParent.valid, false);
    assert.ok(
      wrongParent.issues.some((i) =>
        i.message.includes("Popup cannot be placed inside Container"),
      ),
    );
  });

  it("normalizes set-block-repeatable aliases", () => {
    const result = normalizeEditorOperations([
      {
        type: "setBlockRepeatable",
        blockId: "text-1",
        repeatable: { value: "media", itemName: "media" },
      },
    ]);

    assert.deepEqual(result.issues, []);
    assert.deepEqual(result.operations, [
      {
        type: "set-block-repeatable",
        value: {
          blockId: "text-1",
          repeatable: { value: "media", itemName: "media" },
        },
      },
    ]);
  });

  it("accepts valid set-block-repeatable", () => {
    const result = validateOperationsAgainstDocument({
      document,
      builder: "page",
      schemas: {
        PageLayout: z.object({ children: z.array(z.any()) }),
        Text: textSchema,
      },
      operations: [
        {
          type: "set-block-repeatable",
          value: {
            blockId: "text-1",
            repeatable: { value: "media", itemName: "media" },
          },
        },
      ],
    });

    assert.equal(result.valid, true);
  });

  it("keeps skip and take on set-block-repeatable", () => {
    const result = normalizeEditorOperations([
      {
        type: "set-block-repeatable",
        value: {
          blockId: "text-1",
          repeatable: {
            value: "media",
            itemName: "post",
            skip: 1,
            take: 3,
          },
        },
      },
    ]);

    assert.deepEqual(result.issues, []);
    assert.deepEqual(result.operations, [
      {
        type: "set-block-repeatable",
        value: {
          blockId: "text-1",
          repeatable: {
            value: "media",
            itemName: "post",
            skip: 1,
            take: 3,
          },
        },
      },
    ]);
  });

  it("rejects a negative Repeatable skip", () => {
    const result = validateOperationsAgainstDocument({
      document,
      builder: "page",
      schemas: {
        PageLayout: z.object({ children: z.array(z.any()) }),
        Text: textSchema,
      },
      operations: [
        {
          type: "set-block-repeatable",
          value: {
            blockId: "text-1",
            repeatable: { value: "media", itemName: "post", skip: -1 },
          },
        },
      ],
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.issues.some((issue) =>
        issue.message.includes(
          "repeatable.skip must be a non-negative integer",
        ),
      ),
    );
  });

  it("rejects Repeatable on email builders", () => {
    const result = validateOperationsAgainstDocument({
      document,
      builder: "email",
      schemas: {
        PageLayout: z.object({ children: z.array(z.any()) }),
        Text: textSchema,
      },
      operations: [
        {
          type: "set-block-repeatable",
          value: {
            blockId: "text-1",
            repeatable: { value: "addons", itemName: "item" },
          },
        },
      ],
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.issues.some((issue) =>
        issue.message.includes("not available in the email builder"),
      ),
    );
  });
});
