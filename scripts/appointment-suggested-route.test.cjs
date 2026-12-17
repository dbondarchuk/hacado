const assert = require("node:assert/strict");
const { build } = require("esbuild");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");

test("suggested times use current duration, enforce staff scope, and exclude the edited appointment", async () => {
  const stubs = {
    "@/app/utils":
      "export const getServicesContainer = async () => globalThis.__suggestionRouteServices;",
    "@/lib/auth/require-appointment-update":
      "export const requireCanUpdateAppointment = async () => globalThis.__suggestionRouteAuth;",
    "@/lib/auth/require-permission":
      "export const requirePermission = async () => globalThis.__suggestionRouteAuth;",
    "next/server":
      "export const NextResponse = {json: (data, options) => ({data, status: options?.status ?? 200})};",
    "@hacado/utils/permissions":
      "export const canReassignAppointment = (user) => user.canReassign;",
  };
  const compiledSource = await build({
    entryPoints: [
      path.resolve(
        __dirname,
        "../apps/admin/src/app/api/appointments/suggested-times/route.ts",
      ),
    ],
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node22",
    write: false,
    plugins: [
      {
        name: "route-boundaries",
        setup(builder) {
          builder.onResolve({ filter: /.*/ }, (args) =>
            stubs[args.path]
              ? { path: args.path, namespace: "stub" }
              : undefined,
          );
          builder.onLoad({ filter: /.*/, namespace: "stub" }, (args) => ({
            contents: stubs[args.path],
            loader: "js",
          }));
        },
      },
    ],
  });
  const filename = path.resolve(__dirname, "suggestion-route-test.cjs");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  compiled._compile(compiledSource.outputFiles[0].text, filename);
  const calls = [];
  let appointmentCalls = 0;
  const appointmentQueries = [];
  globalThis.__suggestionRouteServices = {
    configurationService: {
      getConfiguration: async () => ({ timeZone: "America/Toronto" }),
    },
    teamService: { getMemberById: async () => ({ _id: "member" }) },
    bookingService: {
      getAvailability: async (...args) => {
        calls.push(args);
        const times =
          args[0] === 120
            ? ["14:00", "16:00", "17:00", "18:00"]
            : ["14:00", "15:00", "16:00", "17:00", "18:00"];
        return times.map((time) => new Date(`2030-06-01T${time}:00Z`));
      },
      getAppointments: async (query) => {
        appointmentCalls++;
        appointmentQueries.push(query);
        return { items: [] };
      },
    },
  };
  globalThis.__suggestionRouteAuth = {
    ok: true,
    user: { memberId: "member", canReassign: false },
    appointment: { memberId: "member" },
    servicesContainer: globalThis.__suggestionRouteServices,
  };
  const request = (query) => ({
    nextUrl: new URL(
      `https://example.test/api/appointments/suggested-times?${query}`,
    ),
  });
  try {
    const accepted = await compiled.exports.GET(
      request(
        "memberId=member&duration=90&date=2030-06-01&appointmentId=edited",
      ),
    );
    assert.equal(accepted.status, 200);
    assert.equal(accepted.data.slots.length, 4);
    assert.equal(calls[0][0], 90);
    assert.equal(calls[0][1], "member");
    assert.equal(calls[0][2].excludeAppointmentId, "edited");
    assert.equal(calls[0][2].from, undefined);
    assert.equal(calls[0][2].to, undefined);
    assert.deepEqual(appointmentQueries[0].sort, [
      { id: "dateTime", desc: false },
    ]);
    assert.equal(
      appointmentQueries[0].range.end.toISOString(),
      "2030-06-04T03:59:59.999Z",
    );
    const anotherDate = await compiled.exports.GET(
      request(
        "memberId=member&duration=90&date=2040-01-01&appointmentId=edited",
      ),
    );
    assert.deepEqual(anotherDate.data.slots, accepted.data.slots);
    assert.equal(calls[1][2].from, undefined);
    assert.equal(calls[1][2].to, undefined);
    const withoutDate = await compiled.exports.GET(
      request("memberId=member&duration=90&appointmentId=edited"),
    );
    assert.equal(withoutDate.status, 200);
    assert.deepEqual(withoutDate.data.slots, accepted.data.slots);
    const preferredQuery = new URLSearchParams({
      memberId: "member",
      duration: "90",
      appointmentId: "edited",
    });
    preferredQuery.append("preferred", "2030-06-01T18:00:00.000Z");
    preferredQuery.append("preferred", "2030-06-01T15:00:00.000Z");
    preferredQuery.append("preferred", "2030-06-01T19:00:00.000Z");
    const withPreferred = await compiled.exports.GET(request(preferredQuery));
    assert.equal(withPreferred.data.slots.length, 4);
    assert.deepEqual(withPreferred.data.slots.slice(0, 2), [
      new Date("2030-06-01T18:00:00.000Z"),
      new Date("2030-06-01T15:00:00.000Z"),
    ]);
    assert.equal(
      new Set(withPreferred.data.slots.map((slot) => slot.getTime())).size,
      4,
    );
    preferredQuery.set("duration", "120");
    const changedDuration = await compiled.exports.GET(request(preferredQuery));
    assert.equal(changedDuration.data.slots.length, 4);
    assert.equal(
      changedDuration.data.slots[0].toISOString(),
      "2030-06-01T18:00:00.000Z",
    );
    assert.ok(
      !changedDuration.data.slots.some(
        (slot) => slot.toISOString() === "2030-06-01T15:00:00.000Z",
      ),
    );
    const allPreferred = new URLSearchParams({
      memberId: "member",
      duration: "90",
      appointmentId: "edited",
    });
    for (const hour of [18, 17, 16, 15])
      allPreferred.append("preferred", `2030-06-01T${hour}:00:00.000Z`);
    const callsBefore = appointmentCalls;
    const allAvailable = await compiled.exports.GET(request(allPreferred));
    assert.deepEqual(
      allAvailable.data.slots.map((slot) => slot.toISOString()),
      [18, 17, 16, 15].map((hour) => `2030-06-01T${hour}:00:00.000Z`),
    );
    assert.equal(appointmentCalls, callsBefore);
    assert.equal(
      (
        await compiled.exports.GET(
          request(
            "memberId=other&duration=90&date=2030-06-01&appointmentId=edited",
          ),
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await compiled.exports.GET(
          request("memberId=member&duration=0&date=2030-06-01"),
        )
      ).status,
      400,
    );
    assert.equal(calls.length, 6);
  } finally {
    delete globalThis.__suggestionRouteAuth;
    delete globalThis.__suggestionRouteServices;
  }
});
