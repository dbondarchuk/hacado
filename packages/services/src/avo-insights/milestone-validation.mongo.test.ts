import type { InsightCandidate } from "@hacado/types/avo-insights";
import type { IServicesContainer } from "@hacado/types/services";
import { DateTime } from "luxon";
import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

const uri = process.env.AVO_INSIGHTS_TEST_MONGO_URI;
test(
  "milestone validation selects one completed visit even with a large history",
  { skip: !uri },
  async () => {
    const client = new MongoClient(uri!, { monitorCommands: true });
    const dbName = `avo_milestone_test_${randomUUID().replaceAll("-", "")}`;
    await client.connect();
    const db = client.db(dbName);
    process.env.NODE_ENV = "development";
    process.env.MONGODB_URI = uri;
    process.env.MONGODB_DB = dbName;
    (globalThis as any)._mongoClient = client;
    const { validateMilestoneAction } = await import(
      "./core-action-validation"
    );

    const { customerCandidateRows } = await import("./customer-candidates");
    const { upcomingBirthdayCustomers } = await import("./customer-queries");
    const {
      appointmentPattern,
      repeatCancellationRows,
      unpaidAppointmentRows,
      packageOpportunityRows,
      packageCandidateRows,
    } = await import("./appointment-queries");

    const queries: Array<{
      limit?: number;
      projection?: Record<string, number>;
    }> = [];

    client.on("commandStarted", (event) => {
      if (
        event.commandName === "find" &&
        event.command.find === "appointments"
      ) {
        queries.push(event.command);
      }
    });

    const now = new Date();
    const lastVisit = new Date(+now - 2 * 86400000);
    const record = (id: string, dateTime: Date) => ({
      _id: id,
      organizationId: "org",
      customerId: "customer",
      status: "confirmed",
      dateTime,
      totalDuration: 60,
    });

    const insight = {
      target: { type: "customer", customerId: "customer" },
      facts: {
        lastVisit: { value: lastVisit.toISOString() },
        visits: { value: 20010 },
      },
    } as unknown as InsightCandidate;

    const services = {
      customersService: { getCustomer: async () => ({ _id: "customer" }) },
    } as unknown as IServicesContainer;

    const context = { organizationId: "org", services, now };
    const action = { asset: "email" as const, kind: "send-to-target" };

    try {
      const appointments = db.collection("appointments");
      await appointments.createIndex({
        organizationId: 1,
        customerId: 1,
        status: 1,
        dateTime: -1,
      });

      await appointments.insertMany([
        ...Array.from({ length: 20000 }, (_, i) =>
          record(`older-${i}`, new Date(+now - 180 * 86400000)),
        ),
        ...Array.from({ length: 10 }, (_, i) =>
          record(`visit-${i}`, new Date(+lastVisit - i * 86400000)),
        ),
        record("in-progress", new Date(+now - 10 * 60000)),
        record("future", new Date(+now + 86400000)),
      ] as any);

      await db.collection("customers").insertOne({
        _id: "customer",
        organizationId: "org",
        name: "Sam",
      } as any);

      const candidates = await customerCandidateRows(context, "milestone");
      assert.equal(candidates.length, 1);
      assert.equal(candidates[0]?.visits, 20010);

      await db.collection("customers").insertOne({
        _id: "returning",
        organizationId: "org",
        name: "Riley",
      } as any);

      await appointments.insertMany(
        [120, 90, 60].map((days, i) => ({
          ...record(`return-${i}`, new Date(+now - days * 86400000)),
          customerId: "returning",
        })) as any,
      );

      assert.equal(
        (await customerCandidateRows(context, "retention")).some(
          (item) => item.customer._id === "returning",
        ),
        true,
      );

      await appointments.insertOne({
        ...record("return-future", new Date(+now + 86400000)),
        customerId: "returning",
      } as any);

      assert.equal(
        (await customerCandidateRows(context, "retention")).some(
          (item) => item.customer._id === "returning",
        ),
        false,
      );

      await db.collection("customers").insertOne({
        _id: "pattern",
        organizationId: "org",
        name: "Pat",
      } as any);

      const patternDate = new Date(+now - 3 * 86400000);
      await appointments.insertMany([
        ...Array.from({ length: 3 }, (_, i) => ({
          ...record(`noshow-${i}`, patternDate),
          customerId: "pattern",
          memberId: "member",
          status: "noShow",
        })),
        ...Array.from({ length: 3 }, (_, i) => ({
          ...record(`cancel-${i}`, patternDate),
          customerId: "pattern",
          memberId: "member",
          status: "canceled",
        })),
      ] as any);

      await db.collection("appointments-history").insertMany(
        Array.from({ length: 3 }, (_, i) => ({
          organizationId: "org",
          appointmentId: `cancel-${i}`,
          type: "statusChanged",
          dateTime: new Date(+patternDate - 3600000),
          data: { by: "customer", newStatus: "canceled" },
        })) as any,
      );

      assert.equal((await appointmentPattern(context, "no-show")).count, 3);
      assert.equal(
        (await appointmentPattern(context, "late-cancellation")).count,
        3,
      );

      assert.equal((await repeatCancellationRows(context))[0]?.count, 3);

      await db.collection("services").insertOne({
        _id: "service",
        organizationId: "org",
        name: "Massage",
      } as any);

      await appointments.insertMany(
        Array.from({ length: 9 }, (_, i) => ({
          ...record(`package-${i}`, new Date(+now - (i + 2) * 86400000)),
          customerId: `package-customer-${i % 3}`,
          memberId: "member",
          service: { _id: "service" },
        })) as any,
      );

      assert.equal((await packageOpportunityRows(context))[0]?.count, 3);
      await db.collection("appointment-packages").insertOne({
        organizationId: "org",
        status: "active",
        items: [{ serviceId: "service" }],
      });

      assert.equal((await packageOpportunityRows(context)).length, 0);

      await db.collection("customer-packages").insertOne({
        _id: "customer-package",
        organizationId: "org",
        customerId: "customer",
        packageId: "pkg",
        status: "active",
        totalCredits: 10,
        remainingCredits: 2,
        purchasedAt: new Date(+now - 30 * 86400000),
        expiresAt: new Date(+now + 10 * 86400000),
      } as any);

      assert.equal(
        (await packageCandidateRows(context, "package-renewal"))[0]
          ?.customerName,
        "Sam",
      );

      assert.equal(
        (await packageCandidateRows(context, "package-expiry")).length,
        1,
      );

      await db.collection("customer-packages").insertOne({
        _id: "new-package",
        organizationId: "org",
        customerId: "customer",
        packageId: "pkg",
        status: "active",
        totalCredits: 10,
        remainingCredits: 10,
        purchasedAt: now,
      } as any);

      assert.equal(
        (await packageCandidateRows(context, "package-renewal")).length,
        0,
      );

      await db.collection("customers").insertOne({
        _id: "leap",
        organizationId: "org",
        name: "Leap",
        dateOfBirth: new Date("2000-02-29T00:00:00Z"),
      } as any);

      assert.ok(
        (
          await upcomingBirthdayCustomers(
            context,
            DateTime.fromISO("2027-02-25T12:00:00", {
              zone: "America/Toronto",
            }),
          )
        ).some((item) => item._id === "leap"),
      );

      assert.equal(
        await validateMilestoneAction(insight, action, context),
        true,
      );

      assert.equal(queries.at(-1)?.limit, 1);
      assert.deepEqual(queries.at(-1)?.projection, {
        _id: 0,
        dateTime: 1,
        totalDuration: 1,
      });

      await appointments.insertOne(
        record("later-completed", new Date(+now - 2 * 3600000)) as any,
      );

      assert.equal(
        await validateMilestoneAction(insight, action, context),
        false,
      );

      await db.collection("customers").insertOne({
        _id: "unpaid-customer",
        organizationId: "org",
        name: "Taylor",
      } as any);

      await appointments.insertMany([
        {
          ...record("fully-paid", lastVisit),
          customerId: "unpaid-customer",
          totalPrice: 90,
        },
        {
          ...record("partly-paid", lastVisit),
          customerId: "unpaid-customer",
          totalPrice: 90,
        },
      ] as any);

      await db.collection("payments").insertMany([
        {
          organizationId: "org",
          appointmentId: "fully-paid",
          status: "paid",
          type: "payment",
          amount: 85,
        },
        {
          organizationId: "org",
          appointmentId: "fully-paid",
          status: "paid",
          type: "tips",
          amount: 30,
        },
        {
          organizationId: "org",
          appointmentId: "partly-paid",
          status: "paid",
          type: "payment",
          amount: 50,
          refunds: [{ amount: 10 }],
        },
      ]);

      const unpaid = await unpaidAppointmentRows(context);
      assert.deepEqual(
        unpaid.map((item) => [item._id, item.amountLeft]),
        [["partly-paid", 50]],
      );

      await appointments.deleteOne({ _id: "later-completed" } as any);
      await appointments.updateOne({ _id: "visit-0" } as any, {
        $set: { status: "canceled" },
      });

      assert.equal(
        await validateMilestoneAction(insight, action, context),
        false,
      );
    } finally {
      await db.dropDatabase();
      await client.close();
    }
  },
);
