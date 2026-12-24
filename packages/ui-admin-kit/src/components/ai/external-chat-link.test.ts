import assert from "node:assert/strict";
import { test } from "node:test";
import { isExternalChatLink } from "./external-chat-link";

test("Avo opens public website links in a new tab and keeps admin links local", () => {
  const page = "https://admin.example.com/dashboard?activeTab=overview";
  assert.equal(
    isExternalChatLink("https://shop.example.com/services", page),
    true,
  );

  assert.equal(isExternalChatLink("//shop.example.com/", page), true);
  assert.equal(isExternalChatLink("/public-page", page), true);
  assert.equal(isExternalChatLink("/dashboard/customers", page), false);
  assert.equal(
    isExternalChatLink("https://admin.example.com/dashboard/settings", page),
    false,
  );

  assert.equal(isExternalChatLink("?activeTab=calendar", page), false);
  assert.equal(isExternalChatLink("#details", page), false);
  assert.equal(isExternalChatLink("mailto:help@example.com", page), false);
  assert.equal(isExternalChatLink("javascript:alert(1)", page), false);
});
