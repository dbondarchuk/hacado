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
      const create = await POST(
        request("", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            slug: "test",
            brief: {
              businessName: "Test",
              industryTemplate: "salon",
              services: [{ name: "Cut" }],
            },
          }),
        }),
        context([]),
      );

      assert.equal(create.status, 201);
      const demo = await create.json();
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
      const uploaded = await POST(
        request(`/${demo._id}/assets`, { method: "POST", body: form }),
        context([demo._id, "assets"]),
      );

      assert.equal(uploaded.status, 201, await uploaded.clone().text());
      const asset = await uploaded.json();
      const current = await GET(request(`/${demo._id}`), context([demo._id]));
      const saved = await current.json();
      assert.equal(saved.brief.logoUrl, asset.url);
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

      const inUse = await DELETE(
        request(`/${demo._id}/assets/${asset._id}`, { method: "DELETE" }),
        context([demo._id, "assets", asset._id]),
      );

      assert.equal(inUse.status, 409);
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

      const blocked = await POST(
        request(`/${demo._id}/assets`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            kind: "logo",
            url: "http://127.0.0.1/private",
          }),
        }),
        context([demo._id, "assets"]),
      );

      assert.equal(blocked.status, 400);
      const imported = await POST(
        request(`/${demo._id}/assets`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            kind: "additional",
            url: "http://93.184.216.34/reference.txt",
          }),
        }),
        context([demo._id, "assets"]),
      );

      assert.equal(imported.status, 201, await imported.clone().text());
      const importedAsset = await imported.json();
      assert.equal(importedAsset.kind, "additional");
      assert.equal(importedAsset.contentType, "application/octet-stream");
      const downloaded = await GET(
        request(`/${demo._id}/assets/${importedAsset._id}`),
        context([demo._id, "assets", importedAsset._id]),
      );

      assert.equal(await downloaded.text(), "reference file");
      const noAuth = await DELETE(
        new Request(
          `https://console.example/api/demos/${demo._id}/assets/${importedAsset._id}`,
          { method: "DELETE" },
        ),
        context([demo._id, "assets", importedAsset._id]),
      );

      assert.equal(noAuth.status, 401);
      const removed = await DELETE(
        request(`/${demo._id}/assets/${importedAsset._id}`, {
          method: "DELETE",
        }),
        context([demo._id, "assets", importedAsset._id]),
      );

      assert.equal(removed.status, 204);
      assert.equal(objects.has(`/test/${importedAsset.key}`), false);
      const missing = await GET(
        request(`/${demo._id}/assets/${importedAsset._id}`),
        context([demo._id, "assets", importedAsset._id]),
      );

      assert.equal(missing.status, 404);
      const removedAgain = await DELETE(
        request(`/${demo._id}/assets/${importedAsset._id}`, {
          method: "DELETE",
        }),
        context([demo._id, "assets", importedAsset._id]),
      );

      assert.equal(removedAgain.status, 404);
      const stillCurrent = await GET(
        request(`/${demo._id}`),
        context([demo._id]),
      );

      assert.equal((await stillCurrent.json()).brief.logoUrl, asset.url);
      const blockedAdditional = await POST(
        request(`/${demo._id}/assets`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            kind: "additional",
            url: "http://127.0.0.1/private",
          }),
        }),
        context([demo._id, "assets"]),
      );

      assert.equal(blockedAdditional.status, 400);
      const extraForm = new FormData();
      extraForm.set("kind", "additional");
      extraForm.set("file", new Blob(["extra"]), "extra.txt");
      const extraUpload = await POST(
        request(`/${demo._id}/assets`, { method: "POST", body: extraForm }),
        context([demo._id, "assets"]),
      );

      assert.equal(extraUpload.status, 201);
      const extraAsset = await extraUpload.json();
      const deleting = () =>
        DELETE(
          request(`/${demo._id}`, { method: "DELETE" }),
          context([demo._id]),
        );

      assert.equal((await deleting()).status, 409);
      const cancel = await POST(
        request(`/jobs/${latestJob._id}/cancel`, { method: "POST" }),
        context(["jobs", latestJob._id, "cancel"]),
      );

      assert.equal(cancel.status, 200);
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
          .collection("prospect_demos")
          .findOne({ _id: demo._id as never }),
      );

      assert.ok(
        await client
          .db(dbName)
          .collection("prospect_assets")
          .findOne({ _id: asset._id as never }),
      );

      failDelete = false;
      assert.equal((await deleting()).status, 204);
      assert.equal(objects.has(`/test/${asset.key}`), false);
      assert.equal(objects.has(`/test/${extraAsset.key}`), false);
      assert.equal(
        await client
          .db(dbName)
          .collection("prospect_assets")
          .countDocuments({ prospectId: demo._id }),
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
