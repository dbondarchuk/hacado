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

function check(
  policy: (app: any, body: any) => any,
  action: string,
  expected: [boolean, boolean, boolean],
) {
  const permission = policy(appData, { type: action });
  assert.deepEqual(
    [staff, coordinator, admin].map((user) =>
      canInvokeAppProcess(user, "company", permission),
    ),
    expected,
    action,
  );
}

test("forms and weekly schedule restrict actions to their UI permissions", () => {
  const Forms = require("./apps/forms/service/service").FormsConnectedApp;
  const Weekly = require("./apps/weekly-schedule/service").default;
  check(Forms.prototype.getRequiredPermissionForProcess, "forms-create-form", [
    false,
    true,
    true,
  ]);

  check(Weekly.prototype.getRequiredPermissionForProcess, "set-schedules", [
    false,
    true,
    true,
  ]);

  check(Forms.prototype.getRequiredPermissionForProcess, "future-action", [
    false,
    false,
    true,
  ]);

  check(Weekly.prototype.getRequiredPermissionForProcess, "future-action", [
    false,
    false,
    true,
  ]);
});

test("blog configuration is stricter than blog content", () => {
  const Blog = require("./apps/blog/service/service").BlogConnectedApp;
  const policy = Blog.prototype.getRequiredPermissionForProcess;
  check(policy, "create-blog-post", [false, true, true]);
  check(policy, "set-configuration", [false, false, true]);
  check(policy, "future-action", [false, false, true]);
});

test("customer profile can read only customer-filtered form responses", () => {
  const Forms = require("./apps/forms/service/service").FormsConnectedApp;
  const policy = Forms.prototype.getRequiredPermissionForProcess;
  const scoped = policy(appData, {
    type: "forms-get-responses",
    query: { customerId: ["507f1f77bcf86cd799439011"] },
  });

  const unscoped = policy(appData, { type: "forms-get-responses", query: {} });
  const empty = policy(appData, {
    type: "forms-get-responses",
    query: { customerId: [] },
  });

  assert.equal(canInvokeAppProcess(staff, "company", scoped), true);
  assert.equal(canInvokeAppProcess(staff, "company", unscoped), false);
  assert.equal(canInvokeAppProcess(staff, "company", empty), false);
});

test("gift card studio distinguishes purchases, settings and design actions", () => {
  const Studio =
    require("./apps/gift-card-studio/service/service").GiftCardStudioConnectedApp;

  const models = require("./apps/gift-card-studio/models");
  const policy = Studio.prototype.getRequiredPermissionForProcess;
  check(policy, models.GetPurchasedGiftCardsActionType, [true, true, true]);
  check(policy, models.CreatePurchasedGiftCardActionType, [false, true, true]);
  check(policy, models.CreateDesignActionType, [false, true, true]);
  check(policy, models.UpdateSettingsActionType, [false, false, true]);
  check(policy, models.ResendEmailActionType, [false, true, true]);
  check(policy, "future-action", [false, false, true]);
});

test("waitlist access remains available to staff, but settings remain restricted", () => {
  const Waitlist =
    require("./apps/waitlist/service/service").WaitlistConnectedApp;

  const models = require("./apps/waitlist/models");
  const policy = Waitlist.prototype.getRequiredPermissionForProcess;
  check(policy, models.GetWaitlistEntriesActionType, [true, true, true]);
  check(policy, models.DismissWaitlistEntriesActionType, [true, true, true]);
  check(policy, models.SetConfigurationActionType, [false, false, true]);
  check(policy, "future-action", [false, false, true]);
});
