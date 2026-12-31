import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCustomerBirthDate } from "./import-date";

test("parses ISO and unambiguous numeric dates", () => {
  assert.equal(parseCustomerBirthDate("2020-02-29", "auto"), "2020-02-29");
  assert.equal(parseCustomerBirthDate("31/12/1980", "auto"), "1980-12-31");
  assert.equal(parseCustomerBirthDate("12.31.1980", "auto"), "1980-12-31");
  assert.equal(parseCustomerBirthDate("2020/2/3", "auto"), "2020-02-03");
  assert.equal(parseCustomerBirthDate("19900512", "auto"), "1990-05-12");
  assert.equal(parseCustomerBirthDate("12051990", "dmy"), "1990-05-12");
  assert.equal(parseCustomerBirthDate("05121990", "mdy"), "1990-05-12");
});

test("requires an explicit order for ambiguous dates and validates the calendar", () => {
  assert.equal(parseCustomerBirthDate("03/04/1980", "auto"), null);
  assert.equal(parseCustomerBirthDate("03/04/1980", "dmy"), "1980-04-03");
  assert.equal(parseCustomerBirthDate("03/04/1980", "mdy"), "1980-03-04");
  assert.equal(parseCustomerBirthDate("29/02/2021", "dmy"), null);
  assert.equal(parseCustomerBirthDate("01/01/20", "auto"), null);
  assert.equal(parseCustomerBirthDate("1990/05/12", "ymd"), "1990-05-12");
});

test("parses named months", () => {
  assert.equal(parseCustomerBirthDate("15 Jan 1990", "auto"), "1990-01-15");
  assert.equal(
    parseCustomerBirthDate("January 15, 1990", "auto"),
    "1990-01-15",
  );

  assert.equal(parseCustomerBirthDate("15-Jan-1990", "auto"), "1990-01-15");
  assert.equal(parseCustomerBirthDate("1990 Jan 15", "auto"), "1990-01-15");
});

test("converts date-times to calendar dates", () => {
  assert.equal(
    parseCustomerBirthDate("1990-05-12T14:30:00.000Z", "auto"),
    "1990-05-12",
  );

  assert.equal(
    parseCustomerBirthDate("1990-05-12 14:30:00", "auto"),
    "1990-05-12",
  );

  assert.equal(
    parseCustomerBirthDate("12/31/1980 2:30 PM", "mdy"),
    "1980-12-31",
  );

  assert.equal(
    parseCustomerBirthDate("15 Jan 1990 09:15", "auto"),
    "1990-01-15",
  );
});
