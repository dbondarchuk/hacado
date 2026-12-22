import assert from "node:assert/strict";
import { test } from "node:test";
import * as z from "zod";
import { blockSchemaForAi } from "../discovery/schema-json";

test("Avo schemas omit tagged legacy branches and resolve recursive props references", () => {
  const node: z.ZodTypeAny = z.object({
    type: z.literal("paragraph"),
    children: z.array(z.lazy(() => node)).optional(),
  });

  const schema = z.object({
    props: z.object({
      value: z.union([z.array(node), z.any().meta({ aiLegacyOnly: true })]),
    }),
    style: z.object({}),
  });

  assert.equal(
    schema.safeParse({ props: { value: { legacy: true } }, style: {} }).success,
    true,
  );

  const aiSchema = blockSchemaForAi(schema).schema as Record<string, any>;
  assert.equal(JSON.stringify(aiSchema).includes("aiLegacyOnly"), false);
  const value = aiSchema.properties.props.properties.value;
  assert.equal(value.anyOf.length, 1);
  const ref = value.anyOf[0].items.$ref as string;
  assert.ok(ref.startsWith("#/$defs/"));
  const definition = aiSchema.$defs[ref.slice("#/$defs/".length)];
  assert.ok(definition);
  assert.equal(definition.properties.children.items.$ref, ref);
});
