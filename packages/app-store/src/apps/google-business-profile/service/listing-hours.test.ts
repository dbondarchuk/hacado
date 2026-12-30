import assert from "node:assert/strict";
import { test } from "node:test";
import {
  regularHoursDisplayLines,
  specialHoursDisplayLines,
} from "./listing-hours";

test("groups weekday hours and marks closed days", () => {
  const lines = regularHoursDisplayLines(
    "MONDAY 09:00-17:00; TUESDAY 09:00-17:00; WEDNESDAY 09:00-17:00; THURSDAY 09:00-17:00; FRIDAY 09:00-17:00; SATURDAY 10:00-14:00",
    "en",
    "Closed",
  );

  assert.deepEqual(lines, [
    { label: "Mon–Fri", value: "9:00 AM – 5:00 PM" },
    { label: "Sat", value: "10:00 AM – 2:00 PM" },
    { label: "Sun", value: "Closed" },
  ]);
});

test("keeps split shifts on the same day", () => {
  const lines = regularHoursDisplayLines(
    "MONDAY 09:00-12:00; MONDAY 13:00-17:00",
    "en",
    "Closed",
  );

  assert.equal(lines[0]?.label, "Mon");
  assert.match(lines[0]?.value ?? "", /9:00 AM – 12:00 PM/);
  assert.match(lines[0]?.value ?? "", /1:00 PM – 5:00 PM/);
});

test("shows overnight close on the next weekday", () => {
  const lines = regularHoursDisplayLines(
    "FRIDAY 22:00-SATURDAY 02:00",
    "en",
    "Closed",
  );

  const friday = lines.find((line) => line.label === "Fri");
  assert.match(friday?.value ?? "", /Sat/);
});

test("groups consecutive special-hour dates", () => {
  const lines = specialHoursDisplayLines(
    "2026-12-24/2026-12-26 closed; 2026-12-31 10:00-14:00",
    "en",
    "Closed",
  );

  assert.equal(lines[0]?.value, "Closed");
  assert.match(lines[0]?.label ?? "", /Dec 24/);
  assert.match(lines[0]?.label ?? "", /26/);
  assert.equal(lines[1]?.value, "10:00 AM – 2:00 PM");
});
