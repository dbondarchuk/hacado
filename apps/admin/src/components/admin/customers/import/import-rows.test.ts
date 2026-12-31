import assert from "node:assert/strict";
import { test } from "node:test";
import type { Field } from "./import-fields";
import {
  mapCustomerImportRow,
  toPreviewRows,
  type MappedImportRow,
} from "./import-rows";

const mapping: Field[] = ["name", "email", "phone", "dateOfBirth"];

function mapped(
  values: Partial<MappedImportRow> & { rowNumber: number },
): MappedImportRow {
  return {
    sourceId: undefined,
    name: "Jane Doe",
    email: "jane@example.com",
    phone: "+15555550100",
    dateOfBirth: null,
    note: "",
    errors: [],
    ...values,
  };
}

test("strips date-time to a date and requires phone", () => {
  const row = mapCustomerImportRow(
    ["Jane Doe", "jane@example.com", "", "1990-05-12T14:30:00Z"],
    mapping,
    2,
    "US",
    "auto",
  );

  assert.deepEqual(row.errors, [{ type: "fields", fields: ["phone"] }]);
  assert.equal(row.name, "Jane Doe");
  assert.equal(row.email, "jane@example.com");
  assert.equal(row.dateOfBirth, "1990-05-12");
});

test("collects name, email, phone, and date problems", () => {
  assert.deepEqual(
    mapCustomerImportRow(["", "", "", ""], mapping, 2, "US", "auto").errors,
    [
      { type: "name" },
      { type: "fields", fields: ["email"] },
      { type: "fields", fields: ["phone"] },
    ],
  );

  assert.equal(
    mapCustomerImportRow(
      ["Jane", "jane@example.com", "", "03/04/1980"],
      mapping,
      2,
      "US",
      "auto",
    ).errors[0]?.type,
    "date",
  );
});

test("marks existing and in-file duplicates as ignored", () => {
  const preview = toPreviewRows(
    [
      mapped({ rowNumber: 2 }),
      mapped({
        rowNumber: 3,
        name: "Jane Two",
        phone: "+15555550999",
      }),
      mapped({
        rowNumber: 4,
        name: "Alex Lee",
        email: "alex@example.com",
        phone: "+15555550102",
      }),
    ],
    new Map([[4, { id: "c1", name: "Alex Existing" }]]),
  );

  assert.equal(preview[0].status.kind, "ready");
  assert.deepEqual(preview[1].status, { kind: "duplicateFile", rowNumber: 2 });
  assert.deepEqual(preview[2].status, {
    kind: "duplicate",
    customer: { id: "c1", name: "Alex Existing" },
  });
});
