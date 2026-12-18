import {
  MockAIProvider,
  registerAIProvider,
  resetAIProvidersForTests,
  resetTaskConfigurationForTests,
  setTaskConfiguration,
} from "@hacado/ai-builder-core";
import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import http, { createServer } from "node:http";
import { syncBuiltinESMExports } from "node:module";
import { mock, test } from "node:test";
import {
  DELETE,
  GET,
  POST,
} from "../../app/(console)/console/api/demos/[[...path]]/route";
import { GET as schemaGet } from "../../app/(console)/console/api/openapi.json/route";
import {
  DELETE as deleteProspect,
  GET as getProspects,
  PATCH as patchProspect,
  POST as postProspect,
  PUT as putProspect,
} from "../../app/(console)/console/api/prospects/[[...path]]/route";
import { GET as publicGet } from "../../app/(console)/console/public/assets/[id]/route";
import { closeProspectsDatabase } from "./database";
import { prospectsGenerationQueue } from "./queue";

test(
  "asset API uploads and serves logos",
  { skip: !process.env.CONSOLE_DEMOS_TEST_MONGO_URI },
  async () => {
    const objects = new Map<string, Buffer>();
    let failDelete = false;
    const s3 = createServer((req, res) => {
      const key = req.url!.split("?")[0];
      if (req.method === "PUT") {
        const parts: Buffer[] = [];
        req.on("data", (c) => parts.push(c));
        req.on("end", () => {
          objects.set(key, Buffer.concat(parts));
          res.writeHead(200).end();
        });
      } else if (req.method === "GET" && key === "/reference.txt") {
        res.writeHead(200).end("reference file");
      } else if (req.method === "GET" && objects.has(key)) {
        res.writeHead(200).end(objects.get(key));
      } else if (req.method === "DELETE") {
        if (failDelete) return res.writeHead(500).end();

        objects.delete(key);
        res.writeHead(204).end();
      } else res.writeHead(404).end();
    });

    await new Promise<void>((resolve) => s3.listen(0, "127.0.0.1", resolve));
    const originalRequest = http.request;
    const interceptor = mock.method(http, "request", ((
      options: any,
      callback: any,
    ) => {
      if (options?.hostname === "93.184.216.34") {
        return originalRequest(
          {
            ...options,
            hostname: "127.0.0.1",
            port: (s3.address() as { port: number }).port,
          },
          callback,
        );
      }

      return originalRequest(options, callback);
    }) as typeof http.request);

    syncBuiltinESMExports();
    const dbName = `prospect_route_test_${randomUUID().replaceAll("-", "")}`;
    const vars = {
      CONSOLE_API_TOKEN: "test-token",
      CONSOLE_ORIGIN: "https://console.example",
      PROSPECTS_MONGODB_URI: process.env.CONSOLE_DEMOS_TEST_MONGO_URI!,
      PROSPECTS_MONGODB_DB: dbName,
      PROSPECTS_REDIS_URL:
        process.env.CONSOLE_DEMOS_TEST_REDIS_URL || "redis://127.0.0.1:6380/15",
      PROSPECTS_S3_BUCKET: "test",
      PROSPECTS_S3_REGION: "us-east-1",
      PROSPECTS_S3_ENDPOINT: `http://127.0.0.1:${(s3.address() as { port: number }).port}`,
      PROSPECTS_S3_ACCESS_KEY_ID: "test",
      PROSPECTS_S3_SECRET_ACCESS_KEY: "test",
      PROSPECTS_S3_FORCE_PATH_STYLE: "true",
    };

    const old = Object.fromEntries(
      Object.keys(vars).map((key) => [key, process.env[key]]),
    );

    Object.assign(process.env, vars);
    const client = new MongoClient(vars.PROSPECTS_MONGODB_URI);
    await client.connect();
    const headers = {
      authorization: "Bearer test-token",
      host: "console.example",
    };

    const request = (path: string, init?: RequestInit) =>
      new Request(`https://console.example/api/demos${path}`, {
        ...init,
        headers: { ...headers, ...(init?.headers || {}) },
      });

    const context = (path: string[]) => ({ params: Promise.resolve({ path }) });
    try {
      const schema = await schemaGet(
        new Request("https://console.example/api/openapi.json", { headers }),
      );

      assert.equal(schema.status, 200);
      assert.equal((await schema.json()).openapi, "3.1.0");
      assert.equal(
        (await POST(request("", { method: "POST", body: "{}" }), context([])))
          .status,
        404,
      );

      const prospectRequest = (path: string, init?: RequestInit) =>
        new Request(`https://console.example/api/prospects${path}`, {
          ...init,
          headers: { ...headers, "content-type": "application/json" },
        });

      const unauthorized = await postProspect(
        new Request("https://console.example/api/prospects", {
          method: "POST",
        }),
        context([]),
      );

      assert.equal(unauthorized.status, 401);
      const emptyProspects = await getProspects(
        prospectRequest(""),
        context([]),
      );

      assert.equal(emptyProspects.status, 200);
      const createdProspect = await postProspect(
        prospectRequest("", {
          method: "POST",
          body: JSON.stringify({
            businessName: "Profile",
            address: { addressLocality: "Toronto" },
            message: "Private outreach",
            instagram_url: "https://instagram.com/example",
            website_url: "https://example.com",
          }),
        }),
        context([]),
      );

      assert.equal(createdProspect.status, 201);
      const profile = await createdProspect.json();
      assert.equal(profile.status, "discovered");
      assert.equal(
        (
          await patchProspect(
            prospectRequest(`/${profile._id}`, {
              method: "PATCH",
              body: JSON.stringify({ status: "replied" }),
            }),
            context([profile._id]),
          )
        ).status,
        200,
      );

      assert.equal(
        (
          await (
            await getProspects(
              prospectRequest(`/${profile._id}`),
              context([profile._id]),
            )
          ).json()
        ).status,
        "replied",
      );

      assert.equal(
        (
          await patchProspect(
            prospectRequest(`/${profile._id}`, {
              method: "PATCH",
              body: JSON.stringify({ status: "invalid" }),
            }),
            context([profile._id]),
          )
        ).status,
        400,
      );

      registerAIProvider(
        new MockAIProvider(() => ({
          text: "",
          toolCalls: [
            {
              id: "outreach",
              name: "submit_outreach",
              arguments: { opener_variant: "B", message: "Hello Profile!" },
            },
          ],
        })),
      );

      setTaskConfiguration("copywriting", {
        provider: "mock",
        model: "mock-model",
      });

      try {
        const draft = await postProspect(
          prospectRequest(`/${profile._id}/outreach/generate`, {
            method: "POST",
            body: JSON.stringify({
              business: { businessName: "Profile" },
              services: [{ name: "Cut" }],
            }),
          }),
          context([profile._id, "outreach", "generate"]),
        );

        assert.equal(draft.status, 200);
        assert.deepEqual(await draft.json(), {
          opener_variant: "B",
          message: "Hello Profile!",
        });

        const unchanged = await (
          await getProspects(
            prospectRequest(`/${profile._id}`),
            context([profile._id]),
          )
        ).json();

        assert.equal(unchanged.message, "Private outreach");
        const missing = await postProspect(
          prospectRequest("/missing/outreach/generate", {
            method: "POST",
            body: "{}",
          }),
          context(["missing", "outreach", "generate"]),
        );

        assert.equal(missing.status, 404);
      } finally {
        resetAIProvidersForTests();
        resetTaskConfigurationForTests();
      }

      const profileFile = new FormData();
      profileFile.set("kind", "additional");
      profileFile.set("file", new Blob(["private file"]), "file.txt");
      const profileUpload = await postProspect(
        new Request(
          `https://console.example/api/prospects/${profile._id}/assets`,
          { method: "POST", headers, body: profileFile },
        ),
        context([profile._id, "assets"]),
      );

      assert.equal(profileUpload.status, 201);
      const profileAsset = await profileUpload.json();
      assert.equal(objects.has(`/test/${profileAsset.key}`), true);
      const renamedAsset = await patchProspect(
        prospectRequest(`/${profile._id}/assets/${profileAsset._id}`, {
          method: "PATCH",
          body: JSON.stringify({ name: "reference.txt" }),
        }),
        context([profile._id, "assets", profileAsset._id]),
      );

      assert.equal(renamedAsset.status, 200);
      assert.equal(
        (
          await (
            await getProspects(
              prospectRequest(`/${profile._id}/assets`),
              context([profile._id, "assets"]),
            )
          ).json()
        )[0].name,
        "reference.txt",
      );

      const updateBusiness = await patchProspect(
        prospectRequest(`/${profile._id}`, {
          method: "PATCH",
          body: JSON.stringify({
            industry: "hair-salon",
          }),
        }),
        context([profile._id]),
      );

      assert.equal(updateBusiness.status, 200);
      const serviceResponse = await postProspect(
        prospectRequest(`/${profile._id}/services`, {
          method: "POST",
          body: JSON.stringify({ name: "Cut" }),
        }),
        context([profile._id, "services"]),
      );

      assert.equal(serviceResponse.status, 201);
      const serviceRecord = await serviceResponse.json();
      const servicePatch = await patchProspect(
        prospectRequest(`/${profile._id}/services/${serviceRecord._id}`, {
          method: "PATCH",
          body: JSON.stringify({ price: 25 }),
        }),
        context([profile._id, "services", serviceRecord._id]),
      );

      assert.equal(servicePatch.status, 200);
      const servicePut = await putProspect(
        prospectRequest(`/${profile._id}/services/${serviceRecord._id}`, {
          method: "PUT",
          body: JSON.stringify({ name: "Cut", group: "Hair" }),
        }),
        context([profile._id, "services", serviceRecord._id]),
      );

      assert.equal(servicePut.status, 200);
      const serviceList = await (
        await getProspects(
          prospectRequest(`/${profile._id}/services`),
          context([profile._id, "services"]),
        )
      ).json();

      assert.equal(serviceList[0].group, "Hair");
      assert.equal(serviceList[0].price, undefined);
      const payload = {
        slug: "profile-demo",
        settings: {
          instructions: "Minimal design",
        },
      };

      const linked = await postProspect(
        prospectRequest(`/${profile._id}/demos`, {
          method: "POST",
          body: JSON.stringify(payload),
        }),
        context([profile._id, "demos"]),
      );

      assert.equal(linked.status, 201);
      assert.equal(
        (
          await deleteProspect(
            prospectRequest(`/${profile._id}/services/${serviceRecord._id}`, {
              method: "DELETE",
            }),
            context([profile._id, "services", serviceRecord._id]),
          )
        ).status,
        409,
      );

      const linkedDemo = await linked.json();
      assert.equal(linkedDemo.prospectId, profile._id);
      assert.equal(linkedDemo.settings.message, undefined);
      assert.equal(linkedDemo.settings.instructions, "Minimal design");
      assert.equal(
        (
          await GET(
            request(`/${linkedDemo._id}/assets`),
            context([linkedDemo._id, "assets"]),
          )
        ).status,
        404,
      );

      const patched = await patchProspect(
        prospectRequest(`/${profile._id}`, {
          method: "PATCH",
          body: JSON.stringify({
            businessName: "Renamed",
            booking_url: "https://example.com/book",
            businessDescription: "Shared description",
          }),
        }),
        context([profile._id]),
      );

      assert.equal(patched.status, 200);
      const updatedProfile = await (
        await getProspects(
          prospectRequest(`/${profile._id}`),
          context([profile._id]),
        )
      ).json();

      assert.equal(updatedProfile.address.addressLocality, "Toronto");
      assert.equal(updatedProfile.message, "Private outreach");
      assert.equal(updatedProfile.website_url, "https://example.com");

      assert.equal(updatedProfile.booking_url, "https://example.com/book");

      assert.equal(updatedProfile.services, undefined);
      const updatedDemo = await (
        await GET(request(`/${linkedDemo._id}`), context([linkedDemo._id]))
      ).json();

      assert.equal(updatedProfile.businessName, "Renamed");
      assert.equal(updatedProfile.businessDescription, "Shared description");
      assert.equal(updatedDemo.settings.instructions, "Minimal design");
      const invalidPatch = await patchProspect(
        prospectRequest(`/${profile._id}`, {
          method: "PATCH",
          body: JSON.stringify({ rating: 6 }),
        }),
        context([profile._id]),
      );

      assert.equal(invalidPatch.status, 400);
      const missingPatch = await patchProspect(
        prospectRequest("/missing", {
          method: "PATCH",
          body: JSON.stringify({ notes: "Follow up" }),
        }),
        context(["missing"]),
      );

      assert.equal(missingPatch.status, 404);
      const duplicate = await postProspect(
        prospectRequest(`/${profile._id}/demos`, {
          method: "POST",
          body: JSON.stringify({ ...payload, slug: "another-demo" }),
        }),
        context([profile._id, "demos"]),
      );

      assert.equal(duplicate.status, 201);
      const removedDemo = await DELETE(
        request(`/${linkedDemo._id}`, { method: "DELETE" }),
        context([linkedDemo._id]),
      );

      assert.equal(removedDemo.status, 204);
      assert.equal(objects.has(`/test/${profileAsset.key}`), true);
      const deleteProfile = await deleteProspect(
        prospectRequest(`/${profile._id}`, { method: "DELETE" }),
        context([profile._id]),
      );

      assert.equal(deleteProfile.status, 200);
      assert.equal(objects.has(`/test/${profileAsset.key}`), false);
      assert.equal(
        await client
          .db(dbName)
          .collection("prospect_demos")
          .findOne({ _id: linkedDemo._id as never }),
        null,
      );

      const created = await postProspect(
        prospectRequest("", {
          method: "POST",
          body: JSON.stringify({
            businessName: "Test",
            industry: "hair-salon",
          }),
        }),
        context([]),
      );

      const owner = await created.json();
      assert.equal(
        (
          await putProspect(
            prospectRequest(`/${owner._id}/services`, {
              method: "PUT",
              body: JSON.stringify({ services: [{ name: "Cut" }] }),
            }),
            context([owner._id, "services"]),
          )
        ).status,
        200,
      );

      const create = await postProspect(
        prospectRequest(`/${owner._id}/demos`, {
          method: "POST",
          body: JSON.stringify({ slug: "test" }),
        }),
        context([owner._id, "demos"]),
      );

      assert.equal(create.status, 201);
      const demo = await create.json();
      const assetRequest = (path: string, init?: RequestInit) =>
        new Request(
          `https://console.example/api/prospects/${owner._id}/assets${path}`,
          { ...init, headers: { ...headers, ...(init?.headers || {}) } },
        );

      const initialDetail = await GET(
        request(`/${demo._id}`),
        context([demo._id]),
      );

      assert.equal((await initialDetail.json()).latestJob, null);
      const latestJob = {
        _id: randomUUID(),
        demoId: demo._id,
        status: "queued",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await client
        .db(dbName)
        .collection("prospect_demo_jobs")
        .insertOne(latestJob as never);

      const detailWithJob = await GET(
        request(`/${demo._id}`),
        context([demo._id]),
      );

      assert.equal((await detailWithJob.json()).latestJob._id, latestJob._id);
      const listing = await GET(request(""), context([]));
      assert.equal((await listing.json())[0].latestJob._id, latestJob._id);
      const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
      const form = new FormData();
      form.set("kind", "logo");
      form.set("file", new Blob([png], { type: "image/png" }), "logo.png");
      const uploaded = await postProspect(
        assetRequest(``, { method: "POST", body: form }),
        context([owner._id, "assets"]),
      );

      assert.equal(uploaded.status, 201, await uploaded.clone().text());
      const asset = await uploaded.json();
      const current = await GET(request(`/${demo._id}`), context([demo._id]));
      const saved = await current.json();
      assert.equal(
        (
          await (
            await getProspects(
              prospectRequest(`/${owner._id}`),
              context([owner._id]),
            )
          ).json()
        ).logoUrl,
        asset.url,
      );

      assert.equal(saved.pendingImageChanges, true);
      const image = await publicGet(new Request(asset.url), {
        params: Promise.resolve({ id: asset._id }),
      });

      assert.equal(image.status, 200);
      assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);
      await client
        .db(dbName)
        .collection("prospect_demos")
        .updateOne(
          { _id: demo._id as never },
          { $set: { "draft.home.logo": asset.url } },
        );

      const inUse = await deleteProspect(
        assetRequest(`/${asset._id}`, { method: "DELETE" }),
        context([owner._id, "assets", asset._id]),
      );

      assert.equal(inUse.status, 409);
      assert.equal(
        (
          await DELETE(
            request(`/${demo._id}/draft`, { method: "DELETE" }),
            context([demo._id, "draft"]),
          )
        ).status,
        409,
      );

      await client
        .db(dbName)
        .collection("prospect_demos")
        .updateOne({ _id: demo._id as never }, { $unset: { draft: "" } });

      assert.equal(
        (
          await publicGet(new Request(asset.url), {
            params: Promise.resolve({ id: asset._id }),
          })
        ).status,
        200,
      );

      const blocked = await postProspect(
        assetRequest(``, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            kind: "logo",
            url: "http://127.0.0.1/private",
          }),
        }),
        context([owner._id, "assets"]),
      );

      assert.equal(blocked.status, 400);
      const imported = await postProspect(
        assetRequest(``, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            kind: "additional",
            url: "http://93.184.216.34/reference.txt",
          }),
        }),
        context([owner._id, "assets"]),
      );

      assert.equal(imported.status, 201, await imported.clone().text());
      const importedAsset = await imported.json();
      assert.equal(importedAsset.kind, "additional");
      assert.equal(importedAsset.contentType, "application/octet-stream");
      const downloaded = await getProspects(
        assetRequest(`/${importedAsset._id}`),
        context([owner._id, "assets", importedAsset._id]),
      );

      assert.equal(await downloaded.text(), "reference file");
      const noAuth = await deleteProspect(
        new Request(
          `https://console.example/api/prospects/${owner._id}/assets/${importedAsset._id}`,
          { method: "DELETE" },
        ),
        context([owner._id, "assets", importedAsset._id]),
      );

      assert.equal(noAuth.status, 401);
      const removed = await deleteProspect(
        assetRequest(`/${importedAsset._id}`, {
          method: "DELETE",
        }),
        context([owner._id, "assets", importedAsset._id]),
      );

      assert.equal(removed.status, 204);
      assert.equal(objects.has(`/test/${importedAsset.key}`), false);
      const missing = await getProspects(
        assetRequest(`/${importedAsset._id}`),
        context([owner._id, "assets", importedAsset._id]),
      );

      assert.equal(missing.status, 404);
      const removedAgain = await deleteProspect(
        assetRequest(`/${importedAsset._id}`, {
          method: "DELETE",
        }),
        context([owner._id, "assets", importedAsset._id]),
      );

      assert.equal(removedAgain.status, 404);
      const stillCurrent = await GET(
        request(`/${demo._id}`),
        context([demo._id]),
      );

      assert.equal((await stillCurrent.json()).prospectId, owner._id);
      const blockedAdditional = await postProspect(
        assetRequest(``, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            kind: "additional",
            url: "http://127.0.0.1/private",
          }),
        }),
        context([owner._id, "assets"]),
      );

      assert.equal(blockedAdditional.status, 400);
      const extraForm = new FormData();
      extraForm.set("kind", "additional");
      extraForm.set("file", new Blob(["extra"]), "extra.txt");
      const extraUpload = await postProspect(
        assetRequest(``, { method: "POST", body: extraForm }),
        context([owner._id, "assets"]),
      );

      assert.equal(extraUpload.status, 201);
      const extraAsset = await extraUpload.json();
      const deleting = () =>
        deleteProspect(
          prospectRequest(`/${owner._id}`, { method: "DELETE" }),
          context([owner._id]),
        );

      assert.equal((await deleting()).status, 409);
      const cancel = await POST(
        request(`/jobs/${latestJob._id}/cancel`, { method: "POST" }),
        context(["jobs", latestJob._id, "cancel"]),
      );

      assert.equal(cancel.status, 200);
      await client
        .db(dbName)
        .collection("prospect_demos")
        .updateOne({ _id: demo._id as never }, { $set: { "draft.home": {} } });

      assert.equal(
        (
          await DELETE(
            request(`/${demo._id}/draft`, { method: "DELETE" }),
            context([demo._id, "draft"]),
          )
        ).status,
        204,
      );

      assert.equal(
        (
          await DELETE(
            request(`/${demo._id}/draft`, { method: "DELETE" }),
            context([demo._id, "draft"]),
          )
        ).status,
        404,
      );

      const cancelled = await GET(
        request(`/jobs/${latestJob._id}`),
        context(["jobs", latestJob._id]),
      );

      assert.equal((await cancelled.json()).status, "cancelled");

      const queue = process.env.CONSOLE_DEMOS_TEST_REDIS_URL
        ? prospectsGenerationQueue()
        : null;

      if (queue) {
        await queue.add(
          "generate",
          { jobId: latestJob._id },
          { jobId: latestJob._id },
        );
      } else {
        await client
          .db(dbName)
          .collection("prospect_demo_jobs")
          .deleteOne({ _id: latestJob._id as never });
      }

      failDelete = true;
      assert.equal((await deleting()).status, 500);
      assert.ok(
        await client
          .db(dbName)
          .collection("prospects")
          .findOne({ _id: owner._id as never }),
      );

      assert.ok(
        await client
          .db(dbName)
          .collection("prospect_assets")
          .findOne({ _id: asset._id as never }),
      );

      failDelete = false;
      assert.equal((await deleting()).status, 200);
      assert.equal(objects.has(`/test/${asset.key}`), false);
      assert.equal(objects.has(`/test/${extraAsset.key}`), false);
      assert.equal(
        await client
          .db(dbName)
          .collection("prospect_assets")
          .countDocuments({ prospectId: owner._id }),
        0,
      );

      assert.equal(
        await client
          .db(dbName)
          .collection("prospect_demo_jobs")
          .countDocuments({ demoId: demo._id }),
        0,
      );

      if (queue) assert.equal(await queue.getJob(latestJob._id), undefined);
      assert.equal((await deleting()).status, 404);
    } finally {
      interceptor.mock.restore();
      syncBuiltinESMExports();
      await client.db(dbName).dropDatabase();
      await client.close();
      await closeProspectsDatabase();
      if (process.env.CONSOLE_DEMOS_TEST_REDIS_URL) {
        await prospectsGenerationQueue().close();
      }

      await new Promise<void>((resolve) => s3.close(() => resolve()));
      for (const [key, value] of Object.entries(old)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  },
);
