import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { hasUnpublishedDraft } from "./preview-status";
import { ProspectsService } from "./prospects/service";

const uri = process.env.CONSOLE_DEMOS_TEST_MONGO_URI;

test(
  "demo snapshots are isolated and jobs have a single claimant",
  { skip: !uri },
  async () => {
    const client = new MongoClient(uri!);
    await client.connect();
    const db = client.db(
      `prospect_demo_test_${randomUUID().replaceAll("-", "")}`,
    );

    const service = new ProspectsService(db);
    const brief = {
      businessName: "Example",
      industryTemplate: "salon",
      instructions: "Internal outreach notes",
      styling: {
        colors: [{ type: "primary" as const, value: "#abc" }],
        fonts: { primary: "Inter" },
      },
      services: [{ name: "Cut" }],
    };

    try {
      const internalLinks = {
        instagramUrl: "https://instagram.com/example",
        websiteUrl: "https://example.com",
        bookingUrl: "https://example.com/book",
      };

      const demo = await service.create("example", brief, internalLinks);
      assert.deepEqual(
        (await service.get(demo._id))?.internalLinks,
        internalLinks,
      );

      await service.updateBrief(demo._id, brief);
      assert.deepEqual(
        (await service.get(demo._id))?.internalLinks,
        internalLinks,
      );

      await service.updateBrief(demo._id, brief, {
        ...internalLinks,
        bookingUrl: "",
      });

      assert.equal(
        (await service.get(demo._id))?.internalLinks?.bookingUrl,
        "",
      );

      await assert.rejects(service.create("example", brief));
      assert.equal(await service.getPublic("example"), null);
      await service.saveDraft(demo._id, {
        brief,
        home: { version: 1 },
        booking: {},
      });

      await service.publish(demo._id);
      assert.equal(hasUnpublishedDraft((await service.get(demo._id))!), false);
      await service.saveDraft(demo._id, {
        brief,
        home: { version: 2 },
        booking: {},
      });

      assert.equal(hasUnpublishedDraft((await service.get(demo._id))!), true);

      const publicDemo = await service.getPublic("example");
      assert.deepEqual(publicDemo?.published.home, { version: 1 });
      assert.equal(publicDemo?.published.brief.instructions, undefined);
      assert.deepEqual(publicDemo?.published.brief.styling, brief.styling);
      assert.equal(JSON.stringify(publicDemo).includes("instagram.com"), false);
      assert.deepEqual(Object.keys(publicDemo!).sort(), ["published", "slug"]);

      const payment = {
        mode: "percentage" as const,
        currency: "USD" as const,
        amount: 50,
      };

      await service.updateBrief(demo._id, {
        ...brief,
        businessName: "Updated prospect name",
        demoPayment: payment,
      });

      assert.deepEqual(
        (await service.get(demo._id))?.draft?.brief.demoPayment,
        payment,
      );

      assert.deepEqual(
        (await service.list())[0]?.draft?.brief.demoPayment,
        payment,
      );

      assert.equal(
        (await service.get(demo._id))?.draft?.brief.businessName,
        "Example",
      );

      assert.equal(
        (await service.getPublic("example"))?.published.brief.demoPayment,
        undefined,
      );

      await service.publish(demo._id);
      assert.equal(hasUnpublishedDraft((await service.get(demo._id))!), false);
      assert.deepEqual(
        (await service.getPublic("example"))?.published.brief.demoPayment,
        payment,
      );

      assert.deepEqual((await service.getPublic("example"))?.published.home, {
        version: 2,
      });

      await service.updateBrief(demo._id, brief);
      assert.equal(hasUnpublishedDraft((await service.get(demo._id))!), true);
      assert.equal(
        (await service.get(demo._id))?.draft?.brief.demoPayment,
        undefined,
      );

      assert.deepEqual(
        (await service.getPublic("example"))?.published.brief.demoPayment,
        payment,
      );

      await service.publish(demo._id);
      assert.equal(
        (await service.getPublic("example"))?.published.brief.demoPayment,
        undefined,
      );

      const staleSave = await service.saveDraftIfUnchanged(demo._id, 0, {
        brief,
        home: { version: 3 },
        booking: {},
      });

      assert.equal(staleSave.matchedCount, 0);
      assert.deepEqual((await service.get(demo._id))?.draft?.home, {
        version: 2,
      });

      const job = await service.createJob(demo._id);
      const claims = await Promise.all([
        service.claimJob(job._id),
        service.claimJob(job._id),
      ]);

      assert.equal(claims.filter(Boolean).length, 1);
      assert.equal(await service.beginGeneration(demo._id, job._id), true);
      const generationRevision = (await service.get(demo._id))!.revision;
      assert.equal(await service.cancelJob(job._id), "cancelled");
      assert.equal((await service.getJob(job._id))?.status, "cancelled");
      assert.equal(
        (
          await service.saveGeneratedDraft(
            demo._id,
            generationRevision,
            job._id,
            { brief, home: { version: 9 }, booking: {} },
          )
        ).matchedCount,
        0,
      );

      await service.updateJob(job._id, "failed", "late failure");
      assert.equal((await service.getJob(job._id))?.status, "cancelled");
      assert.equal(await service.cancelJob(job._id), "cancelled");
      const queued = await service.createJob(demo._id);
      assert.equal(await service.cancelJob(queued._id), "cancelled");
      assert.equal(await service.claimJob(queued._id), null);
      const next = await service.createJob(demo._id);
      await service.claimJob(next._id);
      assert.equal(await service.beginGeneration(demo._id, next._id), true);
      await db
        .collection("prospect_demos")
        .updateOne(
          { _id: demo._id as never },
          { $set: { pendingImageChanges: true } },
        );

      const nextRevision = (await service.get(demo._id))!.revision;
      assert.equal(await service.cancelJob(job._id), "cancelled");
      assert.equal(
        (
          await service.saveGeneratedDraft(demo._id, nextRevision, next._id, {
            brief,
            home: { version: 4 },
            booking: {},
          })
        ).matchedCount,
        1,
      );

      assert.equal(
        (await service.get(demo._id))?.pendingImageChanges,
        undefined,
      );

      assert.equal(await service.cancelJob("missing"), "not-found");
      const reviewed = await service.createJob(demo._id);
      await service.claimJob(reviewed._id);
      await service.updateJob(reviewed._id, "completed", undefined, [
        "Check the mobile hero",
      ]);

      assert.deepEqual((await service.getJob(reviewed._id))?.qualityNotes, [
        "Check the mobile hero",
      ]);

      await service.deactivate(demo._id);
      assert.equal(await service.getPublic("example"), null);
    } finally {
      await db.dropDatabase();
      await client.close();
    }
  },
);
