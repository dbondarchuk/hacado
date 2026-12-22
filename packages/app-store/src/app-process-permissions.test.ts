import type { SessionUser } from "@hacado/types/users";
import { canInvokeAppProcess } from "@hacado/utils/app-access";
import assert from "node:assert/strict";
import { test } from "node:test";

// App services transitively import editor components; the Node test runner does not load CSS.
require.extensions[".css"] = () => {};

const staff = { role: "staff", memberId: "staff" } as SessionUser;
const coordinator = {
  role: "coordinator",
  memberId: "coordinator",
} as SessionUser;

const admin = { role: "admin", memberId: "admin" } as SessionUser;
const appData = { _id: "app", organizationId: "org", memberId: "admin" };

async function check(
  policy: (app: any, slug: string[], request: Request) => any,
  action: string,
  expected: [boolean, boolean, boolean],
  method = "POST",
) {
  const permission = await policy(
    appData,
    action.split("/"),
    new Request("http://localhost", {
      method,
      ...(method === "GET" ? {} : { body: "{}" }),
    }),
  );

  assert.deepEqual(
    [staff, coordinator, admin].map((user) =>
      canInvokeAppProcess(user, "company", permission),
    ),
    expected,
    action,
  );
}

test("forms and weekly schedule restrict actions to their UI permissions", async () => {
  const Forms = require("./apps/forms/service/service").FormsConnectedApp;
  const Weekly = require("./apps/weekly-schedule/service").default;
  await check(Forms.prototype.getRequiredPermissionForAdminCall, "forms", [
    false,
    true,
    true,
  ]);

  await check(
    Weekly.prototype.getRequiredPermissionForAdminCall,
    "schedules",
    [false, true, true],
    "PUT",
  );

  await check(
    Forms.prototype.getRequiredPermissionForAdminCall,
    "future-action",
    [false, false, true],
  );

  await check(
    Weekly.prototype.getRequiredPermissionForAdminCall,
    "future-action",
    [false, false, true],
  );
});

test("blog configuration is stricter than blog content", async () => {
  const Blog = require("./apps/blog/service/service").BlogConnectedApp;
  const policy = Blog.prototype.getRequiredPermissionForAdminCall;
  await check(policy, "posts", [false, true, true]);
  await check(policy, "configuration", [false, false, true], "PUT");
  await check(policy, "future-action", [false, false, true]);
});

test("customer profile can read only customer-filtered form responses", async () => {
  const Forms = require("./apps/forms/service/service").FormsConnectedApp;
  const policy = Forms.prototype.getRequiredPermissionForAdminCall;
  const permissionFor = (query: Record<string, unknown>) =>
    policy(
      appData,
      ["responses"],
      new Request(
        `http://localhost?${new URLSearchParams(
          Object.fromEntries(
            Object.entries(query).map(([key, value]) => [
              key,
              typeof value === "object" ? JSON.stringify(value) : String(value),
            ]),
          ),
        )}`,
      ),
    );

  const scoped = await permissionFor({
    customerId: ["507f1f77bcf86cd799439011"],
  });

  const unscoped = await permissionFor({});
  const empty = await permissionFor({ customerId: [] });

  assert.equal(canInvokeAppProcess(staff, "company", scoped), true);
  assert.equal(canInvokeAppProcess(staff, "company", unscoped), false);
  assert.equal(canInvokeAppProcess(staff, "company", empty), false);
});

test("gift card studio distinguishes purchases, settings and design actions", async () => {
  const Studio =
    require("./apps/gift-card-studio/service/service").GiftCardStudioConnectedApp;

  const policy = Studio.prototype.getRequiredPermissionForAdminCall;
  await check(policy, "purchases", [true, true, true], "GET");

  await check(policy, "purchases", [false, true, true]);

  await check(policy, "designs", [false, true, true]);
  await check(policy, "settings", [false, false, true], "PUT");
  await check(policy, "purchases/example/emails", [false, true, true]);
  await check(policy, "future-action", [false, false, true]);
});

test("waitlist access remains available to staff, but settings remain restricted", async () => {
  const Waitlist =
    require("./apps/waitlist/service/service").WaitlistConnectedApp;

  const policy = Waitlist.prototype.getRequiredPermissionForAdminCall;
  await check(policy, "entries", [true, true, true], "GET");
  await check(policy, "entries/dismissals", [true, true, true]);
  await check(policy, "configuration", [false, false, true], "PUT");
  await check(policy, "future-action", [false, false, true]);
});
