import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

const uri = process.env.AVO_INSIGHTS_TEST_MONGO_URI;
test(
  "MongoDB insight feed enforces access, groups, pages, counts and bulk dismissal",
  { skip: !uri },
  async () => {
    const client = new MongoClient(uri!);
    const dbName = `avo_feed_test_${randomUUID().replaceAll("-", "")}`;
    await client.connect();
    const db = client.db(dbName);
    process.env.NODE_ENV = "development";
    process.env.MONGODB_URI = uri;
    process.env.MONGODB_DB = dbName;
    (globalThis as any)._mongoClient = client;
    const { AvoInsightsService, defaultInsightSettings, insightCollections } =
      await import("./service");

    const user = {
      organizationId: "org",
      memberId: "member",
      memberStatus: "active",
      role: "owner",
      subscriptionStatus: "active",
      subscriptionPlanTier: "studio",
    } as SessionUser;

    const access = { user, accessibleAppIds: new Set<string>() };
    const service = new AvoInsightsService("org", {} as IServicesContainer);
    service.settings = async () => ({
      ...defaultInsightSettings,
      enabled: true,
    });

    const now = new Date();
    const record = (id: string, extra: Record<string, unknown> = {}) => ({
      _id: id,
      organizationId: "org",
      status: "active",
      category: "customers",
      detectorId: id,
      revision: "v1",
      createdAt: new Date(+now - Number(id.replace(/\D/g, "") || 0) * 1000),
      evaluatedAt: now,
      expiresAt: new Date(+now + 86400000),
      memberIds: [],
      appIds: [],
      permissions: [],
      entityRefs: [],
      ...extra,
    });

    try {
      await db.collection(insightCollections.insights).insertMany([
        ...Array.from({ length: 24 }, (_, i) =>
          record(`i${i}`, { entityRefs: [{ type: "customer", id: "c1" }] }),
        ),
        record("group1", { groupKey: "shared" }),
        record("group2", { groupKey: "shared" }),
        record("hidden", { appIds: ["private"] }),
        record("other", { organizationId: "other" }),
        record("feature", { feature: "packages" }),
        record("permission", {
          permissions: [{ resource: "organization", action: "delete" }],
        }),
        record("wrongentity", {
          entityRefs: [{ type: "appointment", id: "c1" }],
        }),
      ] as any);

      await db.collection(insightCollections.preferences).insertMany([
        {
          organizationId: "org",
          memberId: "member",
          insightId: "i1",
          dismissed: true,
        },
        {
          organizationId: "org",
          memberId: "member",
          insightId: "i2",
          snoozedUntil: new Date(+now + 86400000),
        },
        {
          organizationId: "org",
          memberId: "member",
          insightId: "i3",
          readRevision: "v1",
        },
      ]);

      await db.collection(insightCollections.preparationJobs).insertMany([
        {
          organizationId: "org",
          insightId: "i0",
          revision: "v1",
          status: "queued",
          createdAt: now,
        },
        {
          organizationId: "org",
          insightId: "i0",
          revision: "v1",
          status: "preparing",
          createdAt: new Date(+now - 1000),
        },
        {
          organizationId: "org",
          insightId: "i0",
          revision: "old",
          status: "failed",
          createdAt: now,
        },
      ]);

      const opts = {
        entityType: "customer",
        entityId: "c1",
        category: "customers",
        limit: 10,
      };

      const page1 = await service.list(access, opts);
      const page2 = await service.list(access, { ...opts, page: 2 });
      assert.equal(page1.total, 22);
      assert.equal(page1.unread, 21);
      assert.equal(page1.dismissible, 22);
      assert.equal(page1.groups.length, 10);
      assert.equal(page2.groups.length, 10);
      assert.equal(page1.groups[0]!.insight._id, "i0");
      assert.equal(page1.groups[0]!.insight.materialStatus, "preparing");
      assert.equal(
        new Set([...page1.groups, ...page2.groups].map((g) => g.insight._id))
          .size,
        20,
      );

      const grouped = await service.list(access, { view: "all", limit: 100 });
      assert.equal(
        grouped.groups.find((g) => g.insight.groupKey === "shared")?.related
          .length,
        1,
      );

      assert.ok(!grouped.groups.some((g) => g.insight._id === "hidden"));
      const free = await service.list(
        {
          ...access,
          user: { ...user, subscriptionPlanTier: "free", role: "admin" },
        },
        { view: "all", limit: 100 },
      );

      assert.ok(
        !free.groups.some((g) =>
          ["feature", "permission"].includes(g.insight._id),
        ),
      );

      assert.equal(
        (
          await service.list(
            { ...access, user: { ...user, memberStatus: "inactive" } },
            opts,
          )
        ).total,
        0,
      );

      await db
        .collection(insightCollections.insights)
        .insertMany(
          Array.from({ length: 2101 }, (_, i) =>
            record(`bulk${i}`, { category: "growth" }),
          ) as any,
        );

      assert.equal(
        (await service.list(access, { category: "growth" })).total,
        2101,
      );

      await service.dismissFiltered(access, { category: "growth" });
      assert.equal(
        (await service.list(access, { category: "growth" })).total,
        0,
      );

      assert.equal(
        (await service.list(access, { category: "growth", view: "dismissed" }))
          .total,
        2101,
      );

      await service.dismissFiltered(access, opts);
      assert.equal((await service.list(access, opts)).total, 0);
      assert.equal(
        (await service.list(access, { ...opts, view: "dismissed" })).total,
        23,
      );

      assert.ok(
        (await service.list(access)).groups.some(
          (g) => g.insight.groupKey === "shared",
        ),
      );
    } finally {
      await db.dropDatabase();
      await client.close();
    }
  },
);
