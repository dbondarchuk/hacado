import type { SessionUser } from "@hacado/types/users";
import assert from "node:assert/strict";
import { describe, it, test } from "node:test";
import {
  canChangeAppointmentAssignee,
  canCreateAppointmentForMember,
  canReadAppointment,
  hasPermission,
  notificationAudienceMatches,
  subscriptionAllowsMultipleUsers,
} from "./permissions";

test("staff can update customers without gaining customer deletion", () => {
  const staff = { role: "staff" } as SessionUser;
  assert.equal(hasPermission(staff, "customer", "update"), true);
  assert.equal(hasPermission(staff, "customer", "delete"), false);
});

describe("appointment access", () => {
  const staff = { role: "staff", memberId: "own" } as SessionUser;
  const coordinator = { role: "coordinator", memberId: "other" } as SessionUser;
  const missingMember = { role: "staff" } as SessionUser;

  it("limits staff creation to their own member, including missing IDs", () => {
    assert.equal(canCreateAppointmentForMember(staff, "own"), true);
    assert.equal(canCreateAppointmentForMember(staff, "other"), false);
    assert.equal(canCreateAppointmentForMember(staff, undefined), false);
    assert.equal(
      canCreateAppointmentForMember(missingMember, undefined),
      false,
    );

    assert.equal(canCreateAppointmentForMember(coordinator, "own"), true);
  });

  it("requires reassignment permission to change an assignee", () => {
    assert.equal(canChangeAppointmentAssignee(staff, "own", "own"), true);
    assert.equal(canChangeAppointmentAssignee(staff, "own", "other"), false);
    assert.equal(
      canChangeAppointmentAssignee(coordinator, "own", "other"),
      true,
    );

    assert.equal(canChangeAppointmentAssignee(null, "own", "own"), false);
  });

  it("requires appointment read permission and respects readAll", () => {
    assert.equal(canReadAppointment(staff, "other"), true);
    assert.equal(canReadAppointment(null, "other"), false);
    assert.equal(
      canReadAppointment(
        { role: "invalid" } as unknown as SessionUser,
        "other",
      ),
      false,
    );
  });
});

describe("subscriptionAllowsMultipleUsers", () => {
  it("allows multiple users for fees-exempt orgs regardless of seat ledger", () => {
    assert.equal(subscriptionAllowsMultipleUsers(1, true), true);
    assert.equal(subscriptionAllowsMultipleUsers(undefined, true), true);
  });

  it("uses available seat count when not fees-exempt", () => {
    assert.equal(subscriptionAllowsMultipleUsers(1), false);
    assert.equal(subscriptionAllowsMultipleUsers(5), true);
    assert.equal(subscriptionAllowsMultipleUsers(undefined), false);
    assert.equal(subscriptionAllowsMultipleUsers(1, false), false);
  });
});

describe("notificationAudienceMatches", () => {
  const staff = { memberId: "member-staff", role: "staff" as const };
  const otherStaff = { memberId: "member-other", role: "staff" as const };
  const coordinator = {
    memberId: "member-coord",
    role: "coordinator" as const,
  };

  const owner = { memberId: "member-owner", role: "owner" as const };

  it("allows everyone when audience is omitted", () => {
    assert.equal(notificationAudienceMatches(staff, undefined), true);
    assert.equal(notificationAudienceMatches(staff, null), true);
  });

  it("scopes appointment audience to assignee for staff", () => {
    assert.equal(
      notificationAudienceMatches(staff, {
        appointmentMemberId: "member-staff",
      }),
      true,
    );

    assert.equal(
      notificationAudienceMatches(otherStaff, {
        appointmentMemberId: "member-staff",
      }),
      false,
    );
  });

  it("allows updateAll roles for any appointmentMemberId", () => {
    assert.equal(
      notificationAudienceMatches(coordinator, {
        appointmentMemberId: "member-staff",
      }),
      true,
    );

    assert.equal(
      notificationAudienceMatches(owner, {
        appointmentMemberId: "member-staff",
      }),
      true,
    );
  });

  it("gates billing:read to owner/admin", () => {
    const billingAudience = {
      requiredPermissions: [
        { resource: "billing" as const, action: "read" as const },
      ],
    };

    assert.equal(notificationAudienceMatches(owner, billingAudience), true);
    assert.equal(
      notificationAudienceMatches(coordinator, billingAudience),
      false,
    );

    assert.equal(notificationAudienceMatches(staff, billingAudience), false);
  });

  it("requires all requiredPermissions (company app install)", () => {
    const companyAppAudience = {
      requiredPermissions: [
        { resource: "app" as const, action: "install" as const },
        { resource: "app" as const, action: "useCompany" as const },
      ],
    };

    assert.equal(notificationAudienceMatches(owner, companyAppAudience), true);

    assert.equal(
      notificationAudienceMatches(coordinator, companyAppAudience),
      false,
    );

    assert.equal(notificationAudienceMatches(staff, companyAppAudience), false);
  });

  it("filters by memberIds", () => {
    assert.equal(
      notificationAudienceMatches(staff, {
        memberIds: ["member-staff", "member-owner"],
      }),
      true,
    );

    assert.equal(
      notificationAudienceMatches(otherStaff, {
        memberIds: ["member-staff"],
      }),
      false,
    );
  });

  it("ANDs appointment and permission constraints", () => {
    assert.equal(
      notificationAudienceMatches(staff, {
        appointmentMemberId: "member-staff",
        requiredPermissions: [
          { resource: "billing" as const, action: "read" as const },
        ],
      }),
      false,
    );

    assert.equal(
      notificationAudienceMatches(owner, {
        appointmentMemberId: "member-staff",
        requiredPermissions: [
          { resource: "billing" as const, action: "read" as const },
        ],
      }),
      true,
    );
  });
});
