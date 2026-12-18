import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { hasUnpublishedDraft } from "./preview-status";
import { ProspectRecordsService } from "./prospects/records";
import { ProspectsService } from "./prospects/service";
import { ProspectServicesService } from "./prospects/services";

const uri = process.env.CONSOLE_DEMOS_TEST_MONGO_URI;

test(
  "discarding a draft preserves the published site and rejects stale saves",
  { skip: !uri },
  async () => {
    const client = new MongoClient(uri!);
    await client.connect();
    const db = client.db(
      `discard_draft_test_${randomUUID().replaceAll("-", "")}`,
    );

    try {
      const service = new ProspectsService(db);
      const demo = await service.create(
        "discard-test",
        { instructions: "Keep styling" },
        "prospect",
      );

      const draft = {
        prospect: {
          businessName: "Example",
          industry: "hair-salon" as const,
          services: [{ name: "Cut" }],
        },
        settings: {},
        home: { version: 1 },
        booking: {},
      };

      await service.saveDraft(demo._id, draft);
      await service.publish(demo._id);
      await service.saveDraft(demo._id, { ...draft, home: { version: 2 } });
      const job = await service.createJob(demo._id);
      assert.equal(await service.discardDraft(demo._id), "generation-active");
      await service.cancelJob(job._id);
      const before = (await service.get(demo._id))!;
      assert.equal(await service.discardDraft(demo._id), "discarded");
      const after = (await service.get(demo._id))!;
      assert.equal(after.draft, undefined);
      assert.equal(after.revision, before.revision + 1);
      assert.equal(after.settings.instructions, "Keep styling");
      assert.deepEqual(
        (await service.getPublic("discard-test"))?.published.home,
        { version: 1 },
      );

      assert.equal(
        (await service.saveDraftIfUnchanged(demo._id, before.revision, draft))
          .matchedCount,
        0,
      );

      assert.equal(await service.discardDraft(demo._id), "no-draft");
      assert.equal(await service.discardDraft("missing"), "not-found");
    } finally {
      await db.dropDatabase();
      await client.close();
    }
  },
);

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
    const siteProspect = {
      businessName: "Example",
      industry: "hair-salon" as const,
      services: [{ name: "Cut" }],
    };

    const settings = {
      instructions: "Internal outreach notes",
      styling: {
        colors: [{ type: "primary" as const, value: "#abc" }],
        fonts: { primary: "Inter" },
      },
    };

    try {
      const records = new ProspectRecordsService(db);
      const prospect = await records.create({
        businessName: siteProspect.businessName,
        industry: siteProspect.industry,
        instagram_url: "https://instagram.com/private",
      });

      await new ProspectServicesService(db).replace(
        prospect._id,
        siteProspect.services,
      );

      const demo = await service.create("example", settings, prospect._id);
      assert.equal("brief" in demo, false);
      await assert.rejects(service.create("example", settings, prospect._id));
      assert.equal(await service.getPublic("example"), null);
      const suppliedProspect = {
        businessName: siteProspect.businessName,
        industry: siteProspect.industry,
        services: siteProspect.services,
        instagram_url: "https://instagram.com/private",
        notes: "private outreach",
      };

      await service.saveDraft(demo._id, {
        prospect: suppliedProspect,
        settings,
        home: { version: 1 },
        booking: {},
      });

      await service.publish(demo._id);
      assert.equal(
        JSON.stringify(await service.getPublic("example")).includes(
          "private outreach",
        ),
        false,
      );

      assert.equal(hasUnpublishedDraft((await service.get(demo._id))!), false);
      await service.saveDraft(demo._id, {
        prospect: siteProspect,
        settings,
        home: { version: 2 },
        booking: {},
      });

      assert.equal(hasUnpublishedDraft((await service.get(demo._id))!), true);

      const publicDemo = await service.getPublic("example");
      assert.deepEqual(publicDemo?.published.home, { version: 1 });
      assert.equal(publicDemo?.published.settings.instructions, undefined);
      assert.deepEqual(
        publicDemo?.published.settings.styling,
        settings.styling,
      );

      assert.equal(JSON.stringify(publicDemo).includes("instagram.com"), false);
      assert.deepEqual(Object.keys(publicDemo!).sort(), ["published", "slug"]);

      const payment = {
        mode: "percentage" as const,
        currency: "USD" as const,
        amount: 50,
      };

      await records.patch(prospect._id, {
        businessName: "Updated prospect name",
      });

      await service.updateSettings(demo._id, {
        instructions: settings.instructions,
        styling: settings.styling,
        demoPayment: payment,
      });

      assert.deepEqual(
        (await service.get(demo._id))?.draft?.settings.demoPayment,
        payment,
      );

      assert.deepEqual(
        (await service.list())[0]?.draft?.settings.demoPayment,
        payment,
      );

      assert.equal(
        (await service.get(demo._id))?.draft?.prospect.businessName,
        "Example",
      );

      assert.equal(
        (await service.getPublic("example"))?.published.settings.demoPayment,
        undefined,
      );

      await service.publish(demo._id);
      assert.equal(hasUnpublishedDraft((await service.get(demo._id))!), false);
      assert.deepEqual(
        (await service.getPublic("example"))?.published.settings.demoPayment,
        payment,
      );

      assert.deepEqual((await service.getPublic("example"))?.published.home, {
        version: 2,
      });

      await service.updateSettings(demo._id, {
        instructions: settings.instructions,
        styling: settings.styling,
      });

      assert.equal(hasUnpublishedDraft((await service.get(demo._id))!), true);
      assert.equal(
        (await service.get(demo._id))?.draft?.settings.demoPayment,
        undefined,
      );

      assert.deepEqual(
        (await service.getPublic("example"))?.published.settings.demoPayment,
        payment,
      );

      await service.publish(demo._id);
      assert.equal(
        (await service.getPublic("example"))?.published.settings.demoPayment,
        undefined,
      );

      const staleSave = await service.saveDraftIfUnchanged(demo._id, 0, {
        prospect: siteProspect,
        settings,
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
            {
              prospect: siteProspect,
              settings,
              home: { version: 9 },
              booking: {},
            },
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
            prospect: siteProspect,
            settings,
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
