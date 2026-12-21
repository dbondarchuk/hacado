import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PaymentsService } from "./payments.service";

// Optional local integration test; normal builds do not require a MongoDB instance.
// eslint-disable-next-line turbo/no-undeclared-env-vars
const uri = process.env.REFUND_TEST_MONGO_URI;
test(
  "MongoDB reservations prevent concurrent refunds exceeding the payment",
  { skip: !uri },
  async () => {
    const previousUri = process.env.MONGODB_URI;
    const previousDb = process.env.MONGODB_DB;
    const name = `hacado_refund_test_${randomUUID().replaceAll("-", "")}`;
    process.env.MONGODB_URI = uri;
    process.env.MONGODB_DB = name;
    const client = new MongoClient(uri!);
    await client.connect();
    const db = client.db(name);
    try {
      const { PAYMENTS_COLLECTION_NAME } = await import("./collections");
      await db.collection(PAYMENTS_COLLECTION_NAME).insertOne({
        _id: "pay" as never,
        organizationId: "org",
        amount: 100,
        method: "online",
        status: "paid",
        appId: "app",
        appName: "stripe",
        externalId: "external",
      });

      let calls = 0;
      const service = new PaymentsService(
        "org",
        {
          getAppService: async () => ({
            app: {},
            service: {
              supportsRefundIdempotency: true,
              refundPayment: async () => {
                calls++;
                await new Promise((resolve) => setTimeout(resolve, 20));
                return { success: true };
              },
            },
          }),
        } as any,
        { emit: async () => {} } as any,
      );

      const results = await Promise.all([
        service.refundPayment("pay", 60, {} as any, {
          idempotencyKey: "first-refund-key",
        }),
        service.refundPayment("pay", 60, {} as any, {
          idempotencyKey: "second-refund-key",
        }),
      ]);

      assert.equal(results.filter((result) => result.success).length, 1);
      assert.equal(calls, 1);
      const payment = await db
        .collection(PAYMENTS_COLLECTION_NAME)
        .findOne({ _id: "pay" as never });

      assert.equal(payment?.refunds.length, 1);
      assert.equal(payment?.refunds[0].amount, 60);

      await db.collection(PAYMENTS_COLLECTION_NAME).insertOne({
        _id: "pay2" as never,
        organizationId: "org",
        amount: 100,
        method: "online",
        status: "paid",
        appId: "app",
        appName: "stripe",
        externalId: "external",
      });

      const concurrent = await Promise.all([
        service.refundPayment("pay2", 20, {} as any, {
          idempotencyKey: "same-operation-key",
        }),
        service.refundPayment("pay2", 20, {} as any, {
          idempotencyKey: "same-operation-key",
        }),
      ]);

      assert.ok(concurrent.every((result) => result.success));
      const samePayment = await db
        .collection(PAYMENTS_COLLECTION_NAME)
        .findOne({ _id: "pay2" as never });

      assert.equal(samePayment?.refunds.length, 1);
      assert.equal(samePayment?.refundRequests.length, 1);

      const { writeAppointmentHistory } = await import(
        "./appointment-history-write"
      );

      const entry = {
        type: "paymentRefunded",
        appointmentId: "appointment",
        data: { refundedAmount: 60 },
      } as any;

      const [firstId, secondId] = await Promise.all([
        writeAppointmentHistory(db, "org", entry, {
          idempotencyKey: "refund-operation",
        }),
        writeAppointmentHistory(db, "org", entry, {
          idempotencyKey: "refund-operation",
        }),
      ]);

      assert.equal(firstId, secondId);
      const { APPOINTMENTS_HISTORY_COLLECTION_NAME } = await import(
        "./collections"
      );

      assert.equal(
        await db
          .collection(APPOINTMENTS_HISTORY_COLLECTION_NAME)
          .countDocuments({ _id: firstId as never }),
        1,
      );
    } finally {
      if (!name.startsWith("hacado_refund_test_")) {
        throw new Error("Unexpected test database name");
      }

      await db.dropDatabase();
      await client.close();
      const { getDbClient } = await import("./database");
      await (await getDbClient()).close();
      if (previousUri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = previousUri;

      if (previousDb === undefined) delete process.env.MONGODB_DB;
      else process.env.MONGODB_DB = previousDb;
    }
  },
);
