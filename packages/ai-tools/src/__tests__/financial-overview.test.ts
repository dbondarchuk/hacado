import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveFinancialOverviewQuery } from "../platform/financial-overview";

describe("resolveFinancialOverviewQuery", () => {
  it("resolves a named period in the organization timezone before a query", () => {
    const resolved = resolveFinancialOverviewQuery(
      { period: "thisMonth" },
      "UTC",
    );

    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );

    assert.equal(resolved.period, "thisMonth");
    assert.equal(resolved.includeSeries, true);
    assert.equal(resolved.timeGrouping, "day");
    assert.equal(
      resolved.range?.start?.toISOString(),
      monthStart.toISOString(),
    );

    assert.ok(resolved.range?.end && resolved.range.end > monthStart);
    assert.ok(resolved.compareRange?.start);
    assert.ok(resolved.compareRange?.end);
  });

  it("lets an explicit range replace the named period", () => {
    const resolved = resolveFinancialOverviewQuery(
      {
        period: "thisYear",
        start: "2026-01-01T00:00:00.000Z",
        end: "2026-01-31T00:00:00.000Z",
        timeGrouping: "week",
        includeSeries: false,
      },
      "UTC",
    );

    assert.equal(resolved.period, "custom");
    assert.equal(resolved.compareRange, undefined);
    assert.equal(resolved.timeGrouping, "week");
    assert.equal(resolved.includeSeries, false);
    assert.equal(
      resolved.range?.start?.toISOString(),
      "2026-01-01T00:00:00.000Z",
    );

    assert.equal(
      resolved.range?.end?.toISOString(),
      "2026-01-31T00:00:00.000Z",
    );
  });

  it("omits the series for all time unless asked", () => {
    const resolved = resolveFinancialOverviewQuery(
      { period: "allTime" },
      "UTC",
    );

    assert.equal(resolved.period, "allTime");
    assert.equal(resolved.range, undefined);
    assert.equal(resolved.compareRange, undefined);
    assert.equal(resolved.includeSeries, false);
    assert.equal(resolved.timeGrouping, "month");
  });
});
