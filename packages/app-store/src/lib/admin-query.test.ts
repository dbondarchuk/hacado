import { readHttpQuery } from "@hacado/utils/http-query";
import assert from "node:assert/strict";
import { test } from "node:test";
import { getFormsQuerySchema } from "../apps/forms/models/form";
import { getDesignsQuerySchema } from "../apps/gift-card-studio/models/design";

test("archive filters accept single, repeated and JSON boolean values", () => {
  const parse = (query: string) =>
    readHttpQuery(new Request(`http://localhost/?${query}`), ["isArchived"], {
      booleanArrayFields: ["isArchived"],
    });

  for (const schema of [getFormsQuerySchema, getDesignsQuerySchema]) {
    assert.deepEqual(schema.parse(parse("isArchived=false")).isArchived, [
      false,
    ]);

    assert.deepEqual(
      schema.parse(parse("isArchived=false&isArchived=true")).isArchived,
      [false, true],
    );

    assert.deepEqual(
      schema.parse(parse("isArchived=%5Bfalse%2Ctrue%5D")).isArchived,
      [false, true],
    );

    assert.equal(schema.safeParse(parse("isArchived=no")).success, false);
  }
});
