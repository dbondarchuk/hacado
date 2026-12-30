import { DateTime } from "luxon";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildPerformanceSnapshot,
  mapSearchKeyword,
  performanceDateRange,
  slicePerformanceReport,
} from "./performance";

test("aggregates Google daily metrics into search, maps, and action totals", () => {
  const snapshot = buildPerformanceSnapshot({
    startDate: "2026-12-01",
    endDate: "2026-12-02",
    series: [
      {
        dailyMetric: "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
        timeSeries: {
          datedValues: [
            { date: { year: 2026, month: 12, day: 1 }, value: "10" },
          ],
        },
      },
      {
        dailyMetric: "BUSINESS_IMPRESSIONS_DESKTOP_MAPS",
        timeSeries: {
          datedValues: [
            { date: { year: 2026, month: 12, day: 1 }, value: "4" },
            { date: { year: 2026, month: 12, day: 2 } },
          ],
        },
      },
      {
        dailyMetric: "WEBSITE_CLICKS",
        timeSeries: {
          datedValues: [
            { date: { year: 2026, month: 12, day: 2 }, value: "3" },
          ],
        },
      },
    ],
    keywords: [{ keyword: "hair salon", value: 40 }],
    keywordsStart: "2026-10",
    keywordsEnd: "2026-12",
  });

  assert.equal(snapshot.totals.impressions, 14);
  assert.equal(snapshot.totals.impressionsSearch, 10);
  assert.equal(snapshot.totals.impressionsMaps, 4);
  assert.equal(snapshot.totals.websiteClicks, 3);
  assert.equal(snapshot.daily[0]?.impressions, 14);
  assert.equal(snapshot.daily[1]?.websiteClicks, 3);
});

test("maps a privacy threshold keyword separately from an exact count", () => {
  assert.deepEqual(
    mapSearchKeyword({
      searchKeyword: "cuts near me",
      insightsValue: { threshold: "15" },
    }),
    { keyword: "cuts near me", threshold: 15 },
  );
});

test("slices a 30-day snapshot down to the last 7 days", () => {
  const snapshot = buildPerformanceSnapshot({
    startDate: "2026-11-28",
    endDate: "2026-12-27",
    series: [
      {
        dailyMetric: "CALL_CLICKS",
        timeSeries: {
          datedValues: [
            { date: { year: 2026, month: 12, day: 21 }, value: "2" },
            { date: { year: 2026, month: 12, day: 27 }, value: "5" },
          ],
        },
      },
    ],
    keywords: [],
  });

  const now = DateTime.fromISO("2026-12-28T12:00:00Z", { zone: "utc" });
  const report = slicePerformanceReport(snapshot, 7, {
    available: true,
    fetchedAt: "2026-12-28T00:00:00.000Z",
    now,
  });

  const range = performanceDateRange(7, now);

  assert.equal(report.days, 7);
  assert.equal(range.startDate, "2026-12-21");
  assert.equal(report.totals.callClicks, 7);
});
