import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { WaitlistRepositoryService } from "./repository-service";

const uri = process.env.AVO_INSIGHTS_TEST_MONGO_URI;

test(
  "waitlist demand groups and streams all eligible entries in MongoDB",
  { skip: !uri },
  async () => {
    const client = new MongoClient(uri!);
    await client.connect();
    const db = client.db(
      `avo_waitlist_test_${randomUUID().replaceAll("-", "")}`,
    );

    try {
      await db.collection("services").insertOne({
        _id: "service",
        organizationId: "org",
        name: "Cut",
      } as any);

      await db.collection("waitlist").insertMany([
        ...Array.from({ length: 1002 }, (_, i) => ({
          _id: `entry-${i}`,
          organizationId: "org",
          appId: "app",
          status: "active",
          optionId: "service",
          memberId: "member",
          customerId: `customer-${i}`,
          asSoonAsPossible: true,
          createdAt: new Date(2020, 0, 1),
        })),
        {
          _id: "other-org",
          organizationId: "other",
          appId: "app",
          status: "active",
          optionId: "service",
          memberId: "member",
          asSoonAsPossible: true,
        },
        {
          _id: "inactive",
          organizationId: "org",
          appId: "app",
          status: "dismissed",
          optionId: "service",
          memberId: "member",
          asSoonAsPossible: true,
        },
      ] as any);

      const repository = new WaitlistRepositoryService(
        "app",
        "org",
        async () => db,
        {} as any,
      );

      const groups = await repository.insightDemandGroups(
        "2099-01-01",
        "2099-01-14",
      );

      assert.equal(groups.length, 1);
      assert.equal(groups[0]!.count, 1002);
      assert.equal(groups[0]!.entryIds.length, 1002);
      let count = 0;
      for await (const entry of repository.iterateInsightEntries({
        optionId: "service",
        memberId: "member",
      })) {
        assert.equal(entry.organizationId, "org");
        count++;
      }

      assert.equal(count, 1002);
    } finally {
      await db.dropDatabase();
      await client.close();
    }
  },
);
