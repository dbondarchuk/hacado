import {
  customerSchema,
  getCustomerSchemaWithUniqueCheck,
} from "@hacado/types/customers";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parseCustomerImportCsv } from "./import-csv";
import { parseCustomerBirthDate } from "./import-date";
import {
  detectCustomerImportHeader,
  getImportedName,
  guessField,
  suggestCustomerImportMapping,
  type Field,
} from "./import-fields";

function load(name: string) {
  const parsed = parseCustomerImportCsv(
    readFileSync(join(__dirname, "__fixtures__", name), "utf8"),
  );

  assert.ok("rows" in parsed, `${name} should parse`);
  return parsed.rows;
}

function mapRow(headers: string[], row: string[]) {
  const values: Partial<Record<Field, string>> = {};
  headers.forEach((header, index) => {
    const field = guessField(header);
    if (field !== "ignore") values[field] = row[index] || "";
  });

  return values;
}

test("parses supplied customer files and maps English and French columns", () => {
  const standard = load("01_customers_standard.csv");
  assert.equal(standard.length, 6);
  const first = mapRow(standard[0], standard[1]);
  assert.equal(first.id, "C001");
  assert.equal(first.phone, "+1 919 555 0101");
  assert.equal(first.note, "Prefers morning appointments");
  assert.equal(getImportedName(first), "Maya Chen");
  assert.equal(guessField("Accepts SMS Marketing"), "ignore");
  const french = load("04_customers_semicolon_international.csv");
  const elodie = mapRow(french[0], french[1]);
  assert.equal(getImportedName(elodie), "Élodie Martin");
  assert.equal(elodie.phone, "+33 6 12 34 56 78");
  assert.equal(
    parseCustomerBirthDate(elodie.dateOfBirth!, "dmy"),
    "1992-02-17",
  );

  assert.equal(parseCustomerBirthDate(french[2][4], "auto"), null);
  assert.equal(parseCustomerBirthDate(french[2][4], "dmy"), "1986-07-04");
});

test("preserves headerless rows, quoted text, and formula-like notes as data", () => {
  const headerless = load("03_customers_no_headers.csv");
  assert.equal(headerless.length, 3);
  assert.equal(headerless[0][0], "Nina");
  assert.equal(detectCustomerImportHeader(headerless), false);
  assert.deepEqual(suggestCustomerImportMapping(headerless, false), [
    "firstName",
    "lastName",
    "email",
    "phone",
    "dateOfBirth",
    "ignore",
  ]);

  const full = load("02_customers_full_name.csv");
  assert.equal(full.length, 6);
  assert.equal(
    full[2][4],
    'Note with a comma, and quotation marks: "short nails"',
  );

  const invalid = load("07_customers_validation_cases.csv");
  assert.equal(invalid.length, 8);
  assert.equal(invalid[7][5], "=1+1");
  assert.equal(parseCustomerBirthDate(invalid[3][4], "auto"), null);
});

test("customer validation requires email and phone", () => {
  const base = {
    name: "Taylor Jones",
    knownNames: [],
    knownEmails: [],
    knownPhones: [],
    requireDeposit: "inherit",
  };

  assert.ok(
    customerSchema.safeParse({
      ...base,
      email: "taylor@example.com",
      phone: "+19195550108",
    }).success,
  );

  assert.ok(
    !customerSchema.safeParse({
      ...base,
      email: "taylor@example.com",
      phone: "",
    }).success,
  );

  assert.ok(
    !customerSchema.safeParse({ ...base, email: "", phone: "+19195550108" })
      .success,
  );

  assert.ok(
    !customerSchema.safeParse({
      ...base,
      email: "not-an-email",
      phone: "+19195550112",
    }).success,
  );
});

test("uniqueness checks both email and phone", async () => {
  const schema = getCustomerSchemaWithUniqueCheck(
    async (emails, phones) => {
      assert.deepEqual(emails, ["taylor@example.com"]);
      assert.deepEqual(phones, ["+19195550108"]);
      return { email: true, phone: true };
    },
    "duplicate email",
    "duplicate phone",
  );

  const result = await schema.safeParseAsync({
    name: "Taylor Jones",
    email: "taylor@example.com",
    phone: "+19195550108",
    knownNames: [],
    knownEmails: [],
    knownPhones: [],
    requireDeposit: "inherit",
  });

  assert.ok(result.success);
});
