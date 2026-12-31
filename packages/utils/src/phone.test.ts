import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatStoredPhone,
  phoneDigitsRegex,
  phoneSearchRegex,
  phonesEqual,
} from "./phone";

test("formats phones the way PhoneInput stores them", () => {
  assert.equal(formatStoredPhone("9842914244", "US"), "+1 (984)291-4244");
  assert.equal(formatStoredPhone("+19842914244"), "+1 (984)291-4244");
  assert.equal(formatStoredPhone("+1 (984)291-4244"), "+1 (984)291-4244");
  assert.equal(formatStoredPhone("+33612345678"), "+33 6 12 34 56 78");
  assert.equal(formatStoredPhone("not a phone"), null);
});

test("matches phones across stored formats", () => {
  const pattern = phoneDigitsRegex("+1 (984)291-4244");
  assert.ok(pattern);
  assert.ok(pattern.test("+19842914244"));
  assert.ok(pattern.test("+1 (984)291-4244"));
  assert.ok(pattern.test("1-984-291-4244"));
  assert.equal(pattern.test("+1 (984)291-4245"), false);
  assert.ok(phonesEqual("+19842914244", "+1 (984)291-4244"));
  assert.equal(phonesEqual("+19842914244", ""), false);
});

test("search matches formatted phones by digit sequence", () => {
  const pattern = phoneSearchRegex("9842914244");
  assert.ok(pattern);
  assert.ok(pattern.test("+1 (984)291-4244"));
  assert.ok(pattern.test("+19842914244"));
  assert.equal(phoneSearchRegex("Jane"), null);
  assert.equal(phoneSearchRegex("98"), null);
  assert.equal(phoneSearchRegex("Riley 984"), null);
});
