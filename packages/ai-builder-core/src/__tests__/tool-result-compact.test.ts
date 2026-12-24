import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compactToolResult } from "../orchestration/tool-result-compact";

describe("compactToolResult", () => {
  it("passes through small payloads", () => {
    const raw = compactToolResult({ ok: true, n: 1 });
    assert.equal(JSON.parse(raw).ok, true);
  });

  it("truncates large discovery payloads", () => {
    const raw = compactToolResult(
      {
        blob: "x".repeat(20_000),
      },
      "getBlockSchemas",
    );

    const parsed = JSON.parse(raw);

    assert.equal(parsed.truncated, true);
    assert.ok(parsed.originalChars > 8_000);
    assert.ok(typeof parsed.preview === "string");
  });

  it("does not truncate cloneBlockForInsert trees", () => {
    const payload = { found: true, block: { data: "y".repeat(20_000) } };
    const raw = compactToolResult(payload, "cloneBlockForInsert");

    assert.equal(JSON.parse(raw).found, true);
    assert.equal(raw.includes("truncated"), false);
  });

  it("preserves large saved reference page trees", () => {
    const payload = { available: true, content: { value: "x".repeat(20_000) } };
    assert.deepEqual(
      JSON.parse(compactToolResult(payload, "platform_getPage")),
      payload,
    );
  });

  it("compacts verbose supportedStyles in getBlockSchemas without truncating defaultValue", () => {
    const supportedStyles = Array.from({ length: 85 }, (_, index) => ({
      name: `styleProp${index}`,
      description: `Detailed CSS description for style property number ${index}`,
      category: "layout",
    }));

    const payload = [
      {
        type: "Popup",
        schema: { type: "object", properties: { props: { type: "object" } } },
        defaultValue: {
          props: {
            show: "always",
            overlay: "blur",
            title: { children: [{ type: "InlineText", id: "t1" }] },
            content: { children: [{ type: "Text", id: "b1" }] },
          },
          style: { padding: [{ value: { top: { value: 1.5, unit: "rem" } } }] },
        },
        allowedIn: { type: ["PageLayout"] },
        supportedStyles,
      },
    ];

    assert.ok(JSON.stringify(payload).length > 8_000);

    const raw = compactToolResult(payload, "getBlockSchemas");
    const parsed = JSON.parse(raw);

    assert.ok(Array.isArray(parsed));
    assert.equal(parsed[0].type, "Popup");
    assert.equal(parsed[0].defaultValue.props.show, "always");
    assert.deepEqual(parsed[0].allowedIn, { type: ["PageLayout"] });
    assert.equal(parsed[0].supportedStyles.length, 85);
    assert.equal(parsed[0].supportedStyles[0].name, "styleProp0");
  });

  it("shortens searchBlocks descriptions instead of truncating the hit list", () => {
    const payload = Array.from({ length: 12 }, (_, index) => ({
      type: `Block${index}`,
      displayName: `Block ${index}`,
      category: "layout",
      description: "Usage note. ".repeat(100),
    }));

    assert.ok(JSON.stringify(payload).length > 8_000);

    const raw = compactToolResult(payload, "searchBlocks");
    const parsed = JSON.parse(raw);

    assert.ok(Array.isArray(parsed));
    assert.equal(parsed.length, 12);
    assert.ok(
      parsed[0].description.endsWith("(full notes in getBlockSchemas)"),
    );
  });

  it("does not truncate validateOperations error responses", () => {
    const payload = {
      valid: false,
      issues: Array.from({ length: 100 }, (_, index) => ({
        path: `operations[0].value.block.data.props.items[${index}].value`,
        blockId: `block-${index}`,
        blockType: "Popup",
        message: "Expected valid value for field with detailed guidance",
      })),
    };

    const raw = compactToolResult(payload, "validateOperations");
    const parsed = JSON.parse(raw);

    assert.equal(parsed.valid, false);
    assert.equal(parsed.issues.length, 100);
  });
});
