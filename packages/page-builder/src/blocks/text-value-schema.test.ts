import assert from "node:assert/strict";
import { test } from "node:test";
import * as z from "zod";
import { InlineTextPropsSchema } from "./inline-text/schema";
import { TextPropsSchema } from "./text/schema";

function findSchema(
  value: unknown,
  predicate: (record: Record<string, any>) => boolean,
): Record<string, any> | undefined {
  if (!value || typeof value !== "object") return;

  if (Array.isArray(value)) {
    for (const child of value) {
      const found = findSchema(child, predicate);
      if (found) return found;
    }

    return;
  }

  const record = value as Record<string, any>;
  if (predicate(record)) return record;

  for (const child of Object.values(record)) {
    const found = findSchema(child, predicate);
    if (found) return found;
  }
}

test("defines a single-paragraph inline schema with the shared marks", () => {
  const schema = z.toJSONSchema(InlineTextPropsSchema.shape.props);
  const paragraphArray = findSchema(
    schema,
    (node) =>
      node.type === "array" && node.minItems === 1 && node.maxItems === 1,
  );

  assert.ok(paragraphArray);
  const paragraph = paragraphArray.items;
  assert.equal(paragraph.properties.type.const, "paragraph");
  const run = paragraph.properties.content.items;
  assert.equal(run.additionalProperties, false);
  assert.equal(run.properties.url, undefined);
  assert.equal(run.properties.marks.properties.bold.type, "boolean");
  assert.equal(run.properties.marks.properties.code.type, "boolean");
  assert.equal(JSON.stringify(schema).includes("aiLegacyOnly"), true);
  assert.equal(
    InlineTextPropsSchema.safeParse({
      props: { text: { legacy: true } },
      style: {},
    }).success,
    true,
  );

  assert.equal(
    InlineTextPropsSchema.safeParse({
      props: {
        text: [
          {
            type: "paragraph",
            content: [{ text: "Hello", marks: { bold: true } }],
          },
        ],
      },
      style: {},
    }).success,
    true,
  );
});

test("multiline schema describes recursive blocks while legacy values remain accepted", () => {
  const schema = z.toJSONSchema(TextPropsSchema.shape.props) as Record<
    string,
    any
  >;

  const definitions = schema.$defs as Record<string, any>;
  assert.ok(definitions);
  const block = Object.values(definitions).find(
    (node) => node.properties?.children?.items?.$ref,
  ) as Record<string, any>;

  assert.ok(block);
  const reference = block.properties.children.items.$ref as string;
  assert.ok(reference.startsWith("#/$defs/"));
  assert.ok(definitions[reference.slice("#/$defs/".length)]);
  assert.ok(block.properties.type.enum.includes("tableCell"));
  assert.equal(
    block.properties.content.items.properties.marks.properties.bold.type,
    "boolean",
  );

  assert.equal(block.properties.content.items.properties.url.type, "string");
  assert.equal(JSON.stringify(schema).includes("aiLegacyOnly"), true);
  assert.equal(
    TextPropsSchema.safeParse({
      props: { value: [{ type: "p", children: [{ text: "Old" }] }] },
      style: {},
    }).success,
    true,
  );
});
