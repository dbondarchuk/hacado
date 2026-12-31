import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCustomerImportCsv } from "./import-csv";

test("parses quoted CSV and alternate delimiters", () => {
  assert.deepEqual(
    parseCustomerImportCsv(
      'name,email,phone\n"Doe, Jane", jane@example.com, 123',
    ),
    {
      rows: [
        ["name", "email", "phone"],
        ["Doe, Jane", "jane@example.com", "123"],
      ],
    },
  );

  assert.deepEqual(parseCustomerImportCsv("Jane;jane@example.com;123"), {
    rows: [["Jane", "jane@example.com", "123"]],
  });
});

test("rejects empty, malformed, binary and insufficient-column files", () => {
  assert.deepEqual(parseCustomerImportCsv("  \n"), { error: "empty" });
  assert.deepEqual(parseCustomerImportCsv('name,email,phone\n"unclosed'), {
    error: "csv",
  });

  assert.deepEqual(parseCustomerImportCsv("a,b,\0"), { error: "csv" });
  assert.deepEqual(parseCustomerImportCsv("name\nJane"), { error: "columns" });
});
