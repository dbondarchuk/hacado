import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

const apps = [
  "automatic-ai-discovery",
  "automatic-structured-data",
  "calendar-writer",
  "customer-appointment-updates",
  "custom-scripts",
  "customer-package-email-notification",
  "customer-waitlist-notifications",
  "ics-feed",
  "my-appointment-notifications",
  "my-cabinet",
  "payment-links",
  "paypal",
  "resend",
  "smtp",
  "smart-schedule",
  "square",
  "stripe",
  "text-belt",
  "text-message-auto-reply",
  "text-message-forwarding",
  "url-busy-events",
  "url-schedule-provider",
  "webhooks",
];

test("app configuration references expose real schemas and resolve their references", () => {
  for (const app of apps) {
    const doc = JSON.parse(
      readFileSync(
        resolve(__dirname, `../../public/openapi/${app}/schema.json`),
        "utf8",
      ),
    );
    assert.equal(doc.openapi, "3.1.0", app);
    const operation = doc.paths["/api/apps/{id}/process"].post;
    if (app.startsWith("automatic-")) {
      assert.equal(
        operation.requestBody.content["application/json"].schema.type,
        "null",
        app,
      );
    } else {
      assert.ok(operation.requestBody.required, app);
      assert.ok(doc.components.schemas.ConfigurationInput.properties, app);
    }
    assert.deepEqual(doc.security, [{ apiToken: [] }]);
    const visit = (value: unknown) => {
      if (Array.isArray(value)) return value.forEach(visit);
      if (!value || typeof value !== "object") return;
      for (const [key, child] of Object.entries(value)) {
        if (
          key === "$ref" &&
          typeof child === "string" &&
          child.startsWith("#/")
        ) {
          const target = child
            .slice(2)
            .split("/")
            .reduce(
              (current: any, part) =>
                current?.[part.replace(/~1/g, "/").replace(/~0/g, "~")],
              doc,
            );
          assert.ok(target, `${app}: unresolved reference ${child}`);
        }
        visit(child);
      }
    };
    visit(doc);
  }
});
