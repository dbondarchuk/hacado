import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { test } from "node:test";
import { PaymentsService } from "./payments.service";

test("refund idempotency covers retries, concurrency, and distinct refunds", async (t) => {
  const original = process.env.MONGODB_URI;
  process.env.MONGODB_URI = "mongodb://localhost:27017";
  t.after(() => {
    if (original === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = original;
  });

  let payment: any;
  let failWrite = false;
  const collection = {
    findOne: async () => structuredClone(payment),
    updateOne: async (filter: any, update: any) => {
      assert.ok(filter.$expr);
      const request = update.$push.refundRequests;
      if (
        payment.refundRequests.some((item: any) => item.key === request.key)
      ) {
        return { modifiedCount: 0 };
      }

      const completed = new Set(
        payment.refunds.map((item: any) => item.idempotencyKey),
      );

      const reserved = payment.refundRequests
        .filter((item: any) => !completed.has(item.key))
        .reduce((sum: number, item: any) => sum + item.amount, 0);

      const refunded = payment.refunds.reduce(
        (sum: number, item: any) => sum + item.amount,
        0,
      );

      if (reserved + refunded + request.amount > payment.amount) {
        return { modifiedCount: 0 };
      }

      payment.refundRequests.push(structuredClone(request));
      return { modifiedCount: 1 };
    },
    findOneAndUpdate: async (filter: any, update: any) => {
      if (failWrite) {
        failWrite = false;
        throw new Error("write unavailable");
      }

      const refund = update.$push.refunds;
      assert.equal(filter["refunds.idempotencyKey"].$ne, refund.idempotencyKey);
      if (
        payment.refunds.some(
          (item: any) => item.idempotencyKey === refund.idempotencyKey,
        )
      ) {
        return null;
      }

      payment.refunds.push(structuredClone(refund));
      Object.assign(payment, update.$set);
      return structuredClone(payment);
    },
  };

  t.mock.method(
    MongoClient.prototype,
    "connect",
    async function (this: MongoClient) {
      return this;
    },
  );

  t.mock.method(
    MongoClient.prototype,
    "db",
    () => ({ collection: () => collection }) as any,
  );

  const keys: string[] = [];
  const processed = new Set<string>();
  let actual = 0;
  const events: string[] = [];
  const provider = {
    supportsRefundIdempotency: true,
    refundPayment: async (
      _app: unknown,
      _payment: unknown,
      _amount: number,
      options: { idempotencyKey: string },
    ) => {
      keys.push(options.idempotencyKey);
      if (!processed.has(options.idempotencyKey)) {
        processed.add(options.idempotencyKey);
        actual++;
      }

      await Promise.resolve();
      return { success: true };
    },
  };

  const service = new PaymentsService(
    "org",
    { getAppService: async () => ({ app: {}, service: provider }) } as any,
    {
      emit: async (event: string) => {
        events.push(event);
      },
    } as any,
  );

  const reset = (method = "online") => {
    payment = {
      _id: "pay",
      organizationId: "org",
      amount: 100,
      method,
      status: "paid",
      appId: "app",
      appName: "stripe",
      externalId: "external",
      refunds: [],
      refundRequests: [],
    };

    keys.length = 0;
    processed.clear();
    actual = 0;
    events.length = 0;
  };

  const refund = (amount: number, key: string) =>
    service.refundPayment("pay", amount, {} as any, { idempotencyKey: key });

  await t.test("same key replays and changed amount conflicts", async () => {
    reset();
    const first = await refund(10, "same-key");
    const replay = await refund(10, "same-key");
    assert.ok(first.success && replay.success && replay.replayed);
    assert.equal(first.operationId, replay.operationId);
    assert.equal(actual, 1);
    assert.equal(payment.refunds.length, 1);
    assert.equal(events.length, 2);
    assert.deepEqual(await refund(11, "same-key"), {
      success: false,
      error: "refund_idempotency_conflict",
      status: 409,
      idempotencyKey: "same-key",
    });
  });

  await t.test(
    "concurrent same-key requests emit one local refund",
    async () => {
      reset();
      const results = await Promise.all([
        refund(10, "same-key"),
        refund(10, "same-key"),
      ]);

      assert.ok(results.every((result) => result.success));
      assert.equal(actual, 1);
      assert.equal(payment.refunds.length, 1);
      assert.equal(events.length, 2);
    },
  );

  await t.test(
    "distinct equal refunds use different provider keys",
    async () => {
      reset();
      await refund(10, "first-key");
      await refund(10, "second-key");
      assert.equal(actual, 2);
      assert.notEqual(keys[0], keys[1]);
      assert.equal(payment.refunds.length, 2);
    },
  );

  await t.test(
    "provider success followed by failed local write retries safely",
    async () => {
      reset();
      failWrite = true;
      await assert.rejects(refund(10, "retry-key"), /write unavailable/);
      assert.equal((await refund(10, "retry-key")).success, true);
      assert.equal(keys[0], keys[1]);
      assert.equal(actual, 1);
      assert.equal(payment.refunds.length, 1);
    },
  );

  await t.test("distinct concurrent keys cannot over-reserve", async () => {
    reset();
    const results = await Promise.all([
      refund(60, "one-key"),
      refund(60, "two-key"),
    ]);

    assert.equal(results.filter((result) => result.success).length, 1);
    assert.equal(actual, 1);
    assert.equal(payment.refunds.length, 1);
  });

  await t.test("unsupported processors do not reserve a refund", async () => {
    reset();
    provider.supportsRefundIdempotency = false;
    const result = await refund(10, "unsupported-key");
    assert.ok(
      !result.success && result.error === "idempotent_refund_not_supported",
    );

    assert.equal(payment.refundRequests.length, 0);
    provider.supportsRefundIdempotency = true;
  });

  await t.test(
    "old uncertain requests are not resent after the retry window",
    async () => {
      reset();
      failWrite = true;
      await assert.rejects(refund(10, "old-key"));
      payment.refundRequests[0].startedAt = new Date(
        Date.now() - 13 * 60 * 60 * 1000,
      );

      const result = await refund(10, "old-key");
      assert.ok(
        !result.success && result.error === "refund_idempotency_expired",
      );

      assert.equal(keys.length, 1);
    },
  );

  await t.test("gift-card retries do not duplicate the refund", async () => {
    reset("gift-card");
    await refund(10, "gift-key");
    const replay = await refund(10, "gift-key");
    assert.ok(replay.success && replay.replayed);
    assert.equal(payment.refunds.length, 1);
    assert.equal(events.length, 2);
    assert.equal(actual, 0);
  });
});
