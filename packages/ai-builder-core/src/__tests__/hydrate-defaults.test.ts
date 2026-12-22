import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  hydrateEditorBlock,
  hydrateEditorOperations,
  mergeBlockDataDefaults,
  normalizeAiBlockData,
  normalizeAiStyleMap,
} from "../operations/hydrate-defaults";

describe("hydrate-defaults", () => {
  it("does not let empty style {} wipe defaults", () => {
    const defaults = {
      style: { textAlign: [{ value: "center" }] },
      props: { level: "h2", children: [] },
    };

    const merged = mergeBlockDataDefaults(defaults, {
      style: {},
      props: {
        children: [{ id: "t1", type: "InlineText", data: {} }],
      },
    }) as {
      style: { textAlign: unknown[] };
      props: { level?: string; children: unknown[] };
    };

    assert.deepEqual(merged.style, defaults.style);
    assert.equal(merged.props.level, "h2");
    assert.equal(merged.props.children.length, 1);
  });

  it("does not let empty slot children [] wipe non-empty defaults", () => {
    const defaults = {
      props: {
        title: {
          children: [{ id: "title", type: "InlineContainer", data: {} }],
        },
        content: { children: [{ id: "body", type: "Container", data: {} }] },
      },
    };

    const merged = mergeBlockDataDefaults(defaults, {
      props: {
        title: { children: [] },
        content: { children: [] },
        show: "one-time",
      },
    }) as {
      props: {
        show?: string;
        title: { children: unknown[] };
        content: { children: unknown[] };
      };
    };

    assert.equal(merged.props.show, "one-time");
    assert.equal(merged.props.title.children.length, 1);
    assert.equal(merged.props.content.children.length, 1);
  });

  it("lifts misplaced props.style and coerces Text props.text", () => {
    const normalized = normalizeAiBlockData("Text", {
      props: {
        style: {},
        text: "Dmytro Bondarchuk",
      },
    });

    assert.equal(normalized.style, undefined);
    assert.deepEqual((normalized.props as { value: unknown }).value, [
      { type: "paragraph", content: [{ text: "Dmytro Bondarchuk" }] },
    ]);

    assert.equal((normalized.props as { text?: string }).text, undefined);
  });

  it("normalizes page Markdown and legacy Plate to body blocks", () => {
    const markdown = normalizeAiBlockData(
      "Text",
      {
        props: { value: "Intro **bold**\n\n- One\n- Two" },
      },
      { builder: "page" },
    );

    const value = (markdown.props as { value: any[] }).value;
    assert.deepEqual(value[0], {
      type: "paragraph",
      content: [{ text: "Intro " }, { text: "bold", marks: { bold: true } }],
    });

    assert.equal(value[1].type, "list");
    assert.equal(value[1].children.length, 2);

    const legacy = normalizeAiBlockData(
      "Text",
      {
        props: {
          value: [{ type: "p", children: [{ text: "Hello", bold: true }] }],
        },
      },
      { builder: "page" },
    );

    assert.deepEqual((legacy.props as { value: unknown }).value, [
      {
        type: "paragraph",
        content: [{ text: "Hello", marks: { bold: true } }],
      },
    ]);

    const wrapped = normalizeAiBlockData(
      "Text",
      {
        props: { value: [{ type: "p", children: [{ text: "**bold**" }] }] },
      },
      { builder: "page" },
    );

    assert.deepEqual((wrapped.props as { value: unknown }).value, [
      { type: "paragraph", content: [{ text: "bold", marks: { bold: true } }] },
    ]);

    const wrappedList = normalizeAiBlockData(
      "Text",
      {
        props: { value: [{ type: "p", children: [{ text: "- One\n- Two" }] }] },
      },
      { builder: "page" },
    );

    assert.equal((wrappedList.props as { value: any[] }).value[0].type, "list");
    const linked = normalizeAiBlockData(
      "Text",
      {
        props: { value: "See [booking](/book)." },
      },
      { builder: "page" },
    );

    assert.deepEqual((linked.props as { value: unknown }).value, [
      {
        type: "paragraph",
        content: [
          { text: "See " },
          { text: "booking", url: "/book" },
          { text: "." },
        ],
      },
    ]);
  });

  it("normalizes email Text to rich text", () => {
    const email = normalizeAiBlockData(
      "Text",
      {
        props: { value: "Hello **world**" },
      },
      { builder: "email" },
    );

    assert.deepEqual((email.props as { value: unknown }).value, [
      {
        type: "paragraph",
        content: [{ text: "Hello " }, { text: "world", marks: { bold: true } }],
      },
    ]);
  });

  it("coerces page Heading props.text into InlineText children", () => {
    const normalized = normalizeAiBlockData("Heading", {
      props: {
        text: "Meet our team",
        level: "h2",
      },
    });

    const props = normalized.props as {
      text?: string;
      children: Array<{
        type: string;
        data: {
          props: {
            children: Array<{
              type: string;
              data: { props: { text: string } };
            }>;
          };
        };
      }>;
    };

    assert.equal(props.text, undefined);
    assert.equal(props.children[0]?.type, "InlineContainer");
    assert.equal(props.children[0]?.data.props.children[0]?.type, "InlineText");

    assert.equal(
      props.children[0]?.data.props.children[0]?.data.props.text,
      "Meet our team",
    );
  });

  it("rewrites Text nested under Heading/Button into InlineContainer/InlineText", () => {
    const heading = normalizeAiBlockData("Heading", {
      props: {
        level: "h1",
        children: [
          {
            id: "bad-text",
            type: "Text",
            data: {
              props: {
                value: [
                  { type: "p", children: [{ text: "Gel strengthening" }] },
                ],
              },
            },
          },
        ],
      },
    });

    const headingChildren = (
      heading.props as { children: Array<{ type: string; data: any }> }
    ).children;

    assert.equal(headingChildren[0]?.type, "InlineContainer");
    assert.equal(
      headingChildren[0]?.data.props.children[0]?.type,
      "InlineText",
    );

    assert.equal(
      headingChildren[0]?.data.props.children[0]?.data.props.text,
      "Gel strengthening",
    );

    const button = normalizeAiBlockData("Button", {
      props: {
        type: "link",
        url: "/book",
        children: [
          {
            id: "btn-text",
            type: "Text",
            data: {
              props: {
                value: [{ type: "p", children: [{ text: "Book now" }] }],
              },
            },
          },
        ],
      },
    });

    const buttonChildren = (
      button.props as { children: Array<{ type: string; data: any }> }
    ).children;

    assert.equal(buttonChildren[0]?.type, "InlineContainer");
    assert.equal(
      buttonChildren[0]?.data.props.children[0]?.data.props.text,
      "Book now",
    );
  });

  it("hydrates nested blocks recursively", () => {
    const defaultsByType = new Map<string, unknown>([
      [
        "Container",
        {
          style: { width: [{ value: { value: 100, unit: "%" } }] },
          props: { children: [] },
        },
      ],
      [
        "Heading",
        {
          style: { fontWeight: [{ value: "bold" }] },
          props: { level: "h2", children: [] },
        },
      ],
    ]);

    const hydrated = hydrateEditorBlock(
      {
        id: "c1",
        type: "Container",
        data: {
          props: {
            style: {},
            children: [
              {
                id: "h1",
                type: "Heading",
                data: {
                  props: {
                    style: {},
                    children: [],
                  },
                },
              },
            ],
          },
        },
      },
      defaultsByType,
    );

    assert.ok((hydrated.data as { style?: unknown }).style);
    const child = (
      hydrated.data as {
        props: { children: Array<{ data: { style?: unknown } }> };
      }
    ).props.children[0];

    assert.ok(child.data.style);
  });

  it("coerces string breakpoints and aliases like mobile→max-md", () => {
    const style = normalizeAiStyleMap({
      fontSize: [
        { value: { value: 16, unit: "px" } },
        { value: { value: 14, unit: "px" }, breakpoint: "mobile" },
      ],
      height: [
        {
          value: { value: 200, unit: "px" },
          breakpoint: ["tablet", "nope"],
        },
      ],
    }) as {
      fontSize: Array<{ breakpoint?: string[] }>;
      height: Array<{ breakpoint?: string[] }>;
    };

    assert.equal(style.fontSize[0].breakpoint, undefined);
    assert.deepEqual(style.fontSize[1].breakpoint, ["max-md"]);
    assert.deepEqual(style.height[0].breakpoint, ["md"]);

    const normalized = normalizeAiBlockData("Heading", {
      style: {
        fontSize: [{ value: "1rem", breakpoint: "mobile" }],
      },
      props: { level: "h1", children: [] },
    });

    assert.deepEqual(
      (normalized.style as { fontSize: Array<{ breakpoint?: string[] }> })
        .fontSize[0].breakpoint,
      ["max-md"],
    );

    const ops = hydrateEditorOperations(
      [
        {
          type: "set-block-data",
          value: {
            blockId: "h1",
            data: {
              style: {
                height: [
                  { value: { value: 1, unit: "px" }, breakpoint: "mobile" },
                ],
              },
            },
          },
        } as never,
      ],
      new Map(),
    );

    const patched = ops[0] as {
      value: { data: { style: { height: Array<{ breakpoint?: string[] }> } } };
    };

    assert.deepEqual(patched.value.data.style.height[0].breakpoint, ["max-md"]);
  });

  it("hydrates defaultMetadata for app blocks and preserves explicit metadata", () => {
    const defaultsByType = new Map<string, unknown>();
    const metadataByType = new Map<string, Record<string, unknown>>([
      ["BookingModern", { waitlistAppId: "app-waitlist" }],
      ["GiftCardPurchase", { giftCardStudioAppId: "app-gift" }],
    ]);

    const booking = hydrateEditorBlock(
      {
        id: "b1",
        type: "BookingModern",
        data: { props: {} },
      },
      defaultsByType,
      metadataByType,
    );

    assert.deepEqual(booking.metadata, { waitlistAppId: "app-waitlist" });

    const gift = hydrateEditorBlock(
      {
        id: "g1",
        type: "GiftCardPurchase",
        metadata: { giftCardStudioAppId: "custom-id" },
        data: { props: {} },
      },
      defaultsByType,
      metadataByType,
    );

    assert.deepEqual(gift.metadata, { giftCardStudioAppId: "custom-id" });
  });

  it("assigns ids to AI blocks that omit them", () => {
    const hydrated = hydrateEditorBlock(
      {
        type: "Text",
        data: {
          props: {
            value: [{ type: "p", children: [{ text: "Happy Birthday!" }] }],
          },
        },
      } as any,
      new Map(),
    );

    assert.match(hydrated.id, /^block-/);

    const [operation] = hydrateEditorOperations(
      [
        {
          type: "add-block",
          value: {
            parentBlockId: "root",
            index: 0,
            block: {
              type: "Button",
              data: {
                props: { text: "Book now", url: "{{websiteUrl}}" },
              },
            },
          },
        } as any,
      ],
      new Map(),
    );

    assert.equal(operation.type, "add-block");
    if (operation.type === "add-block") {
      assert.match(String(operation.value.block.id), /^block-/);
    }
  });

  it("keeps email Heading props.text without injecting page InlineContainer children", () => {
    const normalized = normalizeAiBlockData(
      "Heading",
      {
        props: {
          text: "Appointment Reminder",
          level: "h1",
        },
      },
      { builder: "email" },
    );

    const props = normalized.props as Record<string, unknown>;
    assert.equal(props.text, "Appointment Reminder");
    assert.equal(props.level, "h1");
    assert.equal("children" in props, false);

    const [operation] = hydrateEditorOperations(
      [
        {
          type: "add-block",
          value: {
            parentBlockId: "root",
            index: 0,
            block: {
              id: "email-heading-1",
              type: "Heading",
              data: {
                props: { text: "Welcome", level: "h2" },
              },
            },
          },
        } as any,
      ],
      new Map(),
      undefined,
      "email",
    );

    assert.equal(operation.type, "add-block");
    if (operation.type === "add-block") {
      const headingProps = (
        operation.value.block.data as { props: Record<string, unknown> }
      ).props;

      assert.equal(headingProps.text, "Welcome");
      assert.equal("children" in headingProps, false);
    }
  });
});
