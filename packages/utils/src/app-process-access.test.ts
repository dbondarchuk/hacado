import type { SessionUser } from "@hacado/types/users";
import assert from "node:assert/strict";
import { test } from "node:test";
import { canInvokeAppProcess } from "./app-access";

const staff = { role: "staff", memberId: "staff" } as SessionUser;
const coordinator = {
  role: "coordinator",
  memberId: "coordinator",
} as SessionUser;

const admin = { role: "admin", memberId: "admin" } as SessionUser;

test("company actions without a declared policy default to company app management", () => {
  assert.equal(canInvokeAppProcess(staff, "company"), false);
  assert.equal(canInvokeAppProcess(coordinator, "company"), false);
  assert.equal(canInvokeAppProcess(admin, "company"), true);
  assert.equal(canInvokeAppProcess(null, "company"), false);
});

test("declared action permissions distinguish staff reads from writes", () => {
  const read = { resource: "giftCard", action: "read" } as const;
  const update = { resource: "giftCard", action: "update" } as const;
  assert.equal(canInvokeAppProcess(staff, "company", read), true);
  assert.equal(canInvokeAppProcess(staff, "company", update), false);
  assert.equal(canInvokeAppProcess(coordinator, "company", update), true);
  assert.equal(canInvokeAppProcess(null, "company", read), false);
});

test("member apps default to member app permission after ownership is checked", () => {
  assert.equal(canInvokeAppProcess(staff, "member"), true);
  assert.equal(canInvokeAppProcess(null, "member"), false);
});
