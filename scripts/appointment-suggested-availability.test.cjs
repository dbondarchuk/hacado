const assert = require("node:assert/strict");
const { build } = require("esbuild");
const Module = require("node:module");
const path = require("node:path");
const { test } = require("node:test");

test("appointment availability excludes only the edited appointment from DB and synced calendars", async () => {
  const result = await build({
    stdin: {
      contents: 'export { BookingService } from "@hacado/services/booking";',
      resolveDir: path.resolve(__dirname, ".."),
    },
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node22",
    write: false,
    loader: { ".css": "empty" },
    plugins: [
      {
        name: "calendar-provider",
        setup(builder) {
          builder.onResolve({ filter: /^\.\/database$/ }, (args) =>
            args.importer.endsWith("booking.service.ts")
              ? { path: "database", namespace: "test" }
              : undefined,
          );
          builder.onResolve(
            { filter: /^@hacado\/app-store\/services$/ },
            () => ({ path: "app-services", namespace: "test" }),
          );
          builder.onLoad({ filter: /.*/, namespace: "test" }, (args) => ({
            contents:
              args.path === "database"
                ? "export const getDbConnection = async () => globalThis.__suggestionTestDb; export const getDbClient = async () => globalThis.__suggestionTestDb;"
                : "export const AvailableAppServices = { test: () => globalThis.__suggestionCalendarProvider };",
            loader: "js",
          }));
        },
      },
    ],
  });
  const filename = path.resolve(__dirname, "suggestion-booking-test.cjs");
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = Module._nodeModulePaths(__dirname);
  compiled._compile(result.outputFiles[0].text, filename);
  const booking = Object.create(compiled.exports.BookingService.prototype);
  booking.organizationId = "org";
  booking.loggerFactory = () => ({ debug() {}, warn() {}, error() {} });
  booking.getDbClosedEventIds = async () => [];
  booking.getMembersAndCalendarSourceAppIds = async () => [
    { appIds: ["calendar"] },
  ];
  booking.appsService = {
    getAppsData: async () => [{ _id: "calendar", name: "test" }],
    getAppServiceProps: () => ({}),
  };
  let excluded;
  const other = {
    startAt: new Date("2026-12-20T10:00:00Z"),
    endAt: new Date("2026-12-20T11:00:00Z"),
  };
  booking.getDbBusyTimes = async (_start, _end, _member, id) => {
    excluded = id;
    return [other];
  };
  const host = new URL(`https://${process.env.ADMIN_DOMAIN}`).host;
  globalThis.__suggestionCalendarProvider = {
    getBusyTimes: async () => [
      { ...other, uid: `edited@${host}` },
      { ...other, uid: `another@${host}` },
    ],
  };
  try {
    const { DateTime } = require("luxon");
    const from = DateTime.fromISO("2026-12-20T00:00:00Z");
    let dbFilter;
    globalThis.__suggestionTestDb = {
      collection: () => ({
        find: (filter) => {
          dbFilter = filter;
          return { map: () => ({ toArray: async () => [] }) };
        },
      }),
    };
    await compiled.exports.BookingService.prototype.getDbBusyTimes.call(
      booking,
      from,
      from.plus({ days: 1 }),
      "member",
      "edited",
    );
    assert.deepEqual(dbFilter._id, { $ne: "edited" });
    assert.equal(dbFilter.organizationId, "org");
    const events = await booking.getBusyTimes(
      from,
      from.plus({ days: 1 }),
      {},
      "member",
      "edited",
    );
    assert.equal(excluded, "edited");
    assert.equal(events.length, 2);

    booking.configurationService = {
      getConfigurations: async () => ({
        booking: { maxWeeksInFuture: 6 },
        general: { timeZone: "UTC" },
      }),
    };
    booking.scheduleService = { getSchedule: async () => ({}) };
    booking.getBusyTimes = async () => [];
    let checkedRange;
    booking.getAvailableTimes = async (start, end) => {
      checkedRange = { start, end };
      return [start.plus({ days: 21 }).toJSDate()];
    };
    const suggestions = await booking.getAvailability(60, "member", {
      excludeAppointmentId: "edited",
    });
    assert.equal(suggestions.length, 1);
    assert.ok(checkedRange.end.diff(checkedRange.start, "days").days >= 41);
    assert.ok(
      DateTime.fromJSDate(suggestions[0]).diff(checkedRange.start, "days")
        .days >= 21,
    );
  } finally {
    delete globalThis.__suggestionCalendarProvider;
    delete globalThis.__suggestionTestDb;
  }
});
