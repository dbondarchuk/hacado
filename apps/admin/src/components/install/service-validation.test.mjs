import assert from "node:assert/strict";
import test from "node:test";
import { getInstallServiceIssues } from "./service-validation.ts";

const service = (id, name, description, duration = 60) => ({
  clientId: id,
  name,
  description,
  duration,
});

test("reports missing details and invalid durations for each service", () => {
  const issues = getInstallServiceIssues([
    service("a", "Cut", "x", 30),
    service("b", " ", "ok", null),
    service("c", "Valid", "", 60),
  ]);

  assert.deepEqual(
    [...issues],
    [
      ["a", ["description"]],
      ["b", ["name", "duration"]],
    ],
  );
});

test("reports every duplicate using the same normalization as saving", () => {
  const long = "a".repeat(256);
  const issues = getInstallServiceIssues([
    service("a", " Haircut ", "Description"),
    service("b", "haircut", "Description"),
    service("c", `${long}x`, "Description"),
    service("d", `${long}y`, "Description"),
  ]);

  assert.deepEqual(
    [...issues],
    [
      ["a", ["duplicate"]],
      ["b", ["duplicate"]],
      ["c", ["duplicate"]],
      ["d", ["duplicate"]],
    ],
  );
});
