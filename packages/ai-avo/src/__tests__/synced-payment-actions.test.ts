import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  normalizeSyncedPaymentAction,
  readSyncedPaymentProposal,
} from "../synced-payment-actions";

describe("synced payment action aliases", () => {
  it("maps approve wording onto canonical actions", () => {
    assert.equal(normalizeSyncedPaymentAction("approve"), "confirm");
    assert.equal(normalizeSyncedPaymentAction("Approve all"), "confirmAll");
    assert.equal(
      normalizeSyncedPaymentAction("approve-all-matched"),
      "confirmAll",
    );

    assert.equal(normalizeSyncedPaymentAction("decline"), "reject");
    assert.equal(normalizeSyncedPaymentAction("dismiss"), "ignore");
    assert.equal(normalizeSyncedPaymentAction("edit amounts"), "updateAmounts");
    assert.equal(normalizeSyncedPaymentAction("revert"), "revertAmounts");
    assert.equal(normalizeSyncedPaymentAction("not-a-thing"), null);
  });

  it("accepts approve all without a payment id", () => {
    const parsed = readSyncedPaymentProposal({
      paymentAction: "approve all",
      start: "2026-11-01T00:00:00.000Z",
    });

    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.deepEqual(parsed.value, {
      paymentAction: "confirmAll",
      start: "2026-11-01T00:00:00.000Z",
    });
  });

  it("requires an id to approve one payment", () => {
    const parsed = readSyncedPaymentProposal({ paymentAction: "approve" });

    assert.equal(parsed.ok, false);
  });

  it("accepts a provider external id instead of the inbox id", () => {
    const parsed = readSyncedPaymentProposal({
      paymentAction: "approve",
      externalId: "CAP_123",
    });

    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.deepEqual(parsed.value, {
      paymentAction: "confirm",
      externalId: "CAP_123",
    });
  });

  it("unwraps a selector answer down to the inbox id", () => {
    const parsed = readSyncedPaymentProposal({
      paymentAction: "confirm",
      syncedPaymentId: "Jane · 40 USD · CAP_123 - sp_1",
    });

    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.equal(parsed.value.syncedPaymentId, "sp_1");
  });

  it("normalizes a single confirm onto the canonical payload", () => {
    const parsed = readSyncedPaymentProposal({
      paymentAction: "accept",
      syncedPaymentId: "sp_1",
      appointmentId: "ignored",
    });

    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.deepEqual(parsed.value, {
      paymentAction: "confirm",
      syncedPaymentId: "sp_1",
    });
  });
});
