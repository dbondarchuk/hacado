import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { ProspectRecordsService } from "./records";
import { ProspectsService } from "./service";
import { ProspectServicesService } from "./services";

test(
  "prospects and multiple demos use shared business details",
  { skip: !process.env.CONSOLE_DEMOS_TEST_MONGO_URI },
  async () => {
    const client = new MongoClient(process.env.CONSOLE_DEMOS_TEST_MONGO_URI!);
    await client.connect();
    const db = client.db(
      `prospect_records_test_${randomUUID().replaceAll("-", "")}`,
    );

    const records = new ProspectRecordsService(db);
    const demos = new ProspectsService(db);
    const services = new ProspectServicesService(db);
    try {
      const lead = await records.create({
        businessName: "New prospect",
        rating: 4.5,
        message: "Hello",
      });

      const independent = await records.create({ businessName: "Independent" });
      assert.equal(independent.status, "discovered");
      await db
        .collection("prospects")
        .updateOne(
          { _id: independent._id as never },
          { $unset: { status: "" } },
        );

      assert.equal((await records.get(independent._id))?.status, "discovered");
      await services.replace(independent._id, [{ name: "Cut" }]);

      await records.patch(independent._id, {
        industry: "hair-salon",
        businessDescription: "Details",
      });

      assert.equal((await services.list(independent._id))[0].name, "Cut");

      await services.replace(independent._id, []);
      await Promise.all([
        services.create(independent._id, { name: "Color" }),
        services.create(independent._id, { name: "Style" }),
      ]);

      const independentServices = await services.list(independent._id);
      assert.equal(independentServices.length, 2);
      await services.replace(independent._id, independentServices);
      assert.deepEqual(
        await services.list(independent._id),
        independentServices,
      );

      await assert.rejects(
        services.replace(lead._id, [independentServices[0]]),
        /Invalid or duplicate service ID/,
      );

      assert.equal(
        (await records.get(independent._id))?.businessDescription,
        "Details",
      );

      assert.equal(
        (await records.list()).find((item) => item._id === lead._id)?.demoCount,
        0,
      );

      assert.equal(
        await records.update(lead._id, {
          businessName: "Updated prospect",
          notes: "Private",
        }),
        true,
      );

      assert.equal((await records.get(lead._id))?.rating, undefined);
      await records.patch(lead._id, {
        address: {
          streetAddress: "123 Main",
          addressLocality: "Toronto",
          addressCountry: "CA",
        },
      });

      await records.patch(lead._id, { address: { addressRegion: "ON" } });
      assert.equal(
        (await records.get(lead._id))?.address?.streetAddress,
        "123 Main",
      );

      assert.equal((await records.get(lead._id))?.address?.addressRegion, "ON");
      await records.patch(lead._id, { address: { streetAddress: "" } });
      assert.equal((await records.get(lead._id))?.address?.streetAddress, "");
      assert.equal((await records.get(lead._id))?.address?.addressRegion, "ON");
      await records.patch(lead._id, { industry: "hair-salon" });
      await services.replace(lead._id, [{ name: "Cut" }]);

      const first = await records.createDemo(lead._id, "new-prospect", {});
      assert.ok(first);
      const second = await records.createDemo(lead._id, "new-prospect-2", {
        instructions: "Bold design",
        demoPayment: { mode: "full", currency: "USD" },
      });

      assert.ok(second);
      assert.equal((await demos.listForProspect(lead._id)).length, 2);
      const beforeStatusChange = (await demos.get(first._id))!.revision;
      await records.patch(lead._id, { status: "messaged" });
      assert.equal((await records.get(lead._id))?.status, "messaged");
      assert.equal((await demos.get(first._id))!.revision, beforeStatusChange);
      await records.patch(lead._id, {
        industry: "day-spa",
      });

      const firstService = (await services.list(lead._id))[0];
      await services.update(
        lead._id,
        firstService._id,
        { name: "Massage" },
        true,
      );

      assert.equal((await services.list(lead._id))[0].name, "Massage");

      assert.ok((await demos.get(first._id))!.revision > first.revision);
      assert.ok((await demos.get(second._id))!.revision > second.revision);

      assert.equal(
        (await demos.get(second._id))?.settings.instructions,
        "Bold design",
      );

      assert.equal(
        (await demos.get(second._id))?.settings.demoPayment?.mode,
        "full",
      );

      assert.equal(
        (await demos.get(first._id))?.settings.instructions,
        undefined,
      );

      await assert.rejects(services.replace(lead._id, []));
      assert.equal((await services.list(lead._id))[0].name, "Massage");

      const job = await demos.createJob(first._id);
      assert.equal(await records.delete(lead._id), "generation-active");
      assert.ok(await records.get(lead._id));
      await db
        .collection("prospect_demo_jobs")
        .deleteOne({ _id: job._id as never });

      assert.equal(await records.delete(lead._id), "deleted");
      assert.equal(await demos.get(first._id), null);
      assert.equal(await demos.get(second._id), null);
      assert.equal(await records.get(lead._id), null);
      assert.equal(
        await db
          .collection("prospect_services")
          .findOne({ _id: lead._id as never }),
        null,
      );

      const concurrent = await records.create({
        businessName: "Concurrent",
        industry: "hair-salon",
      });

      await services.replace(concurrent._id, [{ name: "Cut" }]);
      const attempts = await Promise.allSettled([
        records.createDemo(concurrent._id, "concurrent-one", {}),
        records.createDemo(concurrent._id, "concurrent-two", {}),
      ]);

      assert.equal(
        attempts.filter((attempt) => attempt.status === "fulfilled").length,
        2,
      );

      assert.equal((await demos.listForProspect(concurrent._id)).length, 2);
    } finally {
      await db.dropDatabase();
      await client.close();
    }
  },
);
