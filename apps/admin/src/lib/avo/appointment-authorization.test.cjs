const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");
const { transformSync } = require("esbuild");

test("Avo applies the appointment assignment permission before creating", async () => {
  const filename = path.join(__dirname, "apply-proposal.ts");
  const source = transformSync(fs.readFileSync(filename, "utf8"), {
    loader: "ts",
    format: "cjs",
    target: "node22",
  }).code;

  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  const staff = {
    role: "staff",
    memberId: "own",
    subscriptionStatus: "active",
  };

  const stubs = {
    "@hacado/logger": { getLoggerFactory: () => () => ({}) },
    "@hacado/types/booking": {
      appointmentEventSchema: {
        safeParse: (data) => ({ success: true, data }),
      },
    },
    "@hacado/utils/permissions": require("@hacado/utils/permissions"),
    zod: require("zod"),
    "@/lib/auth/require-permission": {
      requirePermission: async () => ({ ok: true, user: staff }),
    },
    "@/lib/billing/subscription-access": {
      isSubscriptionInactive: () => false,
      isSubscriptionPastDue: () => false,
    },
  };

  compiled.require = (id) => stubs[id] ?? {};
  compiled._compile(source, filename);

  let reachedCatalog = 0;
  const services = {
    catalogService: {
      getService: async () => {
        reachedCatalog++;
        throw new Error("catalog reached");
      },
    },
  };

  const apply = (memberId) =>
    compiled.exports.applyAppointmentProposal(
      services,
      staff,
      {},
      {
        payload: {
          action: "create",
          event: { serviceId: "service", memberId },
        },
      },
    );

  assert.deepEqual(await apply("other"), {
    status: "error",
    message: "Forbidden",
  });

  assert.deepEqual(await apply(undefined), {
    status: "error",
    message: "Forbidden",
  });

  assert.equal(reachedCatalog, 0);
  await assert.rejects(apply("own"), /catalog reached/);
  assert.equal(reachedCatalog, 1);
});

test("Avo checks reassignment permissions, saves the assignee, and validates statuses", async () => {
  const filename = path.join(__dirname, "apply-proposal.ts");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  let user = { role: "staff", memberId: "own", subscriptionStatus: "active" };
  const appointment = {
    memberId: "own",
    service: { _id: "service" },
    dateTime: new Date("2030-01-01T12:00:00Z"),
    totalDuration: 60,
    totalPrice: 100,
    fields: { name: "Alex", email: "alex@example.com", phone: "+14165551234" },
  };

  const updates = [];
  const statuses = [];
  const services = {
    bookingService: {
      getAppointment: async () => appointment,
      updateAppointment: async (_id, input) => updates.push(input),
      changeAppointmentStatus: async (_id, status) => statuses.push(status),
    },
    catalogService: {
      getService: async () => ({
        _id: "service",
        name: "Service",
        durationType: "fixed",
        duration: 60,
        price: 100,
      }),
      getFieldsByNames: async () => [],
    },
    configurationService: {
      getConfiguration: async () => ({ timeZone: "UTC" }),
    },
  };

  const stubs = {
    "@hacado/logger": { getLoggerFactory: () => () => ({}) },
    "@hacado/types/booking": require("@hacado/types/booking"),
    "@hacado/utils/permissions": require("@hacado/utils/permissions"),
    zod: require("zod"),
    "@/lib/auth/require-appointment-update": {
      requireCanUpdateAppointment: async () => ({
        ok: true,
        user,
        appointment,
        servicesContainer: services,
      }),
    },
    "@/lib/billing/subscription-access": {
      isSubscriptionInactive: () => false,
      isSubscriptionPastDue: () => false,
    },
  };

  compiled.require = (id) => stubs[id] ?? {};
  compiled._compile(
    transformSync(fs.readFileSync(filename, "utf8"), {
      loader: "ts",
      format: "cjs",
      target: "node22",
    }).code,
    filename,
  );

  const apply = (payload) =>
    compiled.exports.applyAppointmentProposal(
      services,
      user,
      { actor: "member", actorId: "own" },
      { payload },
    );

  assert.equal(
    (
      await apply({
        action: "reassign",
        appointmentId: "appointment",
        memberId: "other",
      })
    ).message,
    "Forbidden",
  );

  assert.equal(
    (
      await apply({
        action: "update",
        appointmentId: "appointment",
        memberId: "other",
      })
    ).message,
    "Forbidden",
  );

  assert.equal(updates.length, 0);
  user = { ...user, role: "coordinator" };
  assert.equal(
    (
      await apply({
        action: "reassign",
        appointmentId: "appointment",
        memberId: "other",
      })
    ).status,
    "applied",
  );

  assert.equal(updates[0].event.memberId, "other");
  assert.equal(
    (
      await apply({
        action: "update",
        appointmentId: "appointment",
        memberId: "third",
      })
    ).status,
    "applied",
  );

  assert.equal(updates[1].event.memberId, "third");
  assert.equal(
    (
      await apply({
        action: "updateStatus",
        appointmentId: "appointment",
        status: "invented",
      })
    ).status,
    "error",
  );

  assert.equal(
    (
      await apply({
        action: "updateStatus",
        appointmentId: "appointment",
        status: "pending",
      })
    ).status,
    "error",
  );

  assert.deepEqual(statuses, []);
  assert.equal(
    (
      await apply({
        action: "updateStatus",
        appointmentId: "appointment",
        status: "confirmed",
      })
    ).status,
    "applied",
  );

  assert.deepEqual(statuses, ["confirmed"]);
});
