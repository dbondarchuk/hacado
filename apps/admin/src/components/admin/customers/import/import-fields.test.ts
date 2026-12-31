import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectCustomerImportHeader,
  getImportedName,
  guessField,
  suggestCustomerImportMapping,
} from "./import-fields";

test("maps common ID and separate name headers", () => {
  assert.equal(guessField("Customer ID"), "id");
  assert.equal(guessField("First_Name"), "firstName");
  assert.equal(guessField("Last Name"), "lastName");
  assert.equal(
    getImportedName({ firstName: " Jane ", lastName: " Doe " }),
    "Jane Doe",
  );

  assert.equal(
    getImportedName({ name: "Jane Doe", firstName: "Jane" }),
    "Jane Doe",
  );
});

test("detects headers and suggests mappings for headerless customer rows", () => {
  const rows = [
    [
      "Nina",
      "Patel",
      "nina@example.com",
      "+1 919 555 0109",
      "1990-06-15",
      "Prefers evenings",
    ],
    ["Owen", "Davis", "owen@example.com", "+1 919 555 0110", "1985-10-22", ""],
  ];

  assert.equal(detectCustomerImportHeader(rows), false);
  assert.deepEqual(suggestCustomerImportMapping(rows, false), [
    "firstName",
    "lastName",
    "email",
    "phone",
    "dateOfBirth",
    "ignore",
  ]);

  const withHeader = [
    ["First Name", "Last Name", "Email", "Phone", "Birthday", "Notes"],
    ...rows,
  ];

  assert.equal(detectCustomerImportHeader(withHeader), true);
  assert.deepEqual(suggestCustomerImportMapping(withHeader, true), [
    "firstName",
    "lastName",
    "email",
    "phone",
    "dateOfBirth",
    "note",
  ]);
});

test("leaves uncertain and duplicate candidate columns unmapped", () => {
  const rows = [
    ["Maya Chen", "maya@example.com", "other@example.com", "12345"],
    ["Sam Lee", "sam@example.com", "else@example.com", "67890"],
  ];

  assert.equal(detectCustomerImportHeader(rows), false);
  assert.deepEqual(suggestCustomerImportMapping(rows, false), [
    "ignore",
    "ignore",
    "ignore",
    "ignore",
  ]);

  assert.equal(
    detectCustomerImportHeader([
      ["Name", "something else"],
      ["Maya Chen", "value"],
    ]),
    false,
  );
});

test("suggests mappings for a single headerless row without dropping it", () => {
  const rows = [["Maya Chen", "maya@example.com", "+1 (919) 555-0101"]];
  assert.equal(detectCustomerImportHeader(rows), false);
  assert.deepEqual(suggestCustomerImportMapping(rows, false), [
    "name",
    "email",
    "phone",
  ]);
});

test("does not mistake an invalid date for a phone number", () => {
  const rows = [["Maya Chen", "maya@example.com", "2027-02-30"]];
  assert.deepEqual(suggestCustomerImportMapping(rows, false), [
    "name",
    "email",
    "ignore",
  ]);
});
