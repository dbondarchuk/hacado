import { MongoClient } from "mongodb";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { test } from "node:test";
import { ProspectAssetsService, assetContentType } from "./assets";
import { importPublicFile } from "./import-file";

const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
test("identifies supported images and refuses private URL imports", async () => {
  assert.equal(assetContentType(png), "image/png");
  assert.equal(assetContentType(Buffer.from("<svg></svg>")), null);
  await assert.rejects(
    importPublicFile("http://127.0.0.1/image.png"),
    /public address/,
  );

  await assert.rejects(
    importPublicFile("http://[::1]/image.png"),
    /public address/,
  );

  await assert.rejects(importPublicFile("file:///etc/passwd"), /HTTP or HTTPS/);
});

test(
  "uploads prospect files to S3 and persists logo metadata",
  { skip: !process.env.CONSOLE_DEMOS_TEST_MONGO_URI },
  async () => {
    const objects = new Map<string, Buffer>();
    const server = createServer((req, res) => {
      const key = req.url!.split("?")[0];
      if (req.method === "PUT") {
        const chunks: Buffer[] = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", () => {
          objects.set(key, Buffer.concat(chunks));
          res.writeHead(200);
          res.end();
        });
      } else if (req.method === "GET" && objects.has(key)) {
        res.writeHead(200, { "content-type": "image/png" });
        res.end(objects.get(key));
      } else if (req.method === "DELETE") {
        objects.delete(key);
        res.writeHead(204);
        res.end();
      } else {
        res.writeHead(404);
        res.end();
      }
    });

    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );

    const port = (server.address() as { port: number }).port;
    const names = [
      "PROSPECTS_S3_BUCKET",
      "PROSPECTS_S3_REGION",
      "PROSPECTS_S3_ENDPOINT",
      "PROSPECTS_S3_ACCESS_KEY_ID",
      "PROSPECTS_S3_SECRET_ACCESS_KEY",
      "PROSPECTS_S3_FORCE_PATH_STYLE",
    ] as const;

    const old = Object.fromEntries(
      names.map((name) => [name, process.env[name]]),
    );

    Object.assign(process.env, {
      PROSPECTS_S3_BUCKET: "test-bucket",
      PROSPECTS_S3_REGION: "us-east-1",
      PROSPECTS_S3_ENDPOINT: `http://127.0.0.1:${port}`,
      PROSPECTS_S3_ACCESS_KEY_ID: "test",
      PROSPECTS_S3_SECRET_ACCESS_KEY: "test",
      PROSPECTS_S3_FORCE_PATH_STYLE: "true",
    });

    const client = new MongoClient(process.env.CONSOLE_DEMOS_TEST_MONGO_URI!);
    await client.connect();
    const db = client.db(
      `prospect_assets_test_${randomUUID().replaceAll("-", "")}`,
    );

    try {
      await db
        .collection("prospects")
        .insertOne({ _id: "test" as never, businessName: "Test" });

      await db.collection("prospect_demos").insertOne({
        _id: "demo" as never,
        prospectId: "test",
        brief: {},
        revision: 0,
      });

      const service = new ProspectAssetsService(db);
      const logo = await service.upload(
        "test",
        "logo",
        "logo.png",
        png,
        "https://console.example",
      );

      assert.equal(logo.contentType, "image/png");
      assert.deepEqual(Buffer.from(await service.read(logo)), png);
      assert.equal(
        (await db.collection("prospects").findOne({ _id: "test" as never }))
          ?.logoUrl,
        logo.url,
      );

      const file = await service.upload(
        "test",
        "additional",
        "notes.txt",
        Buffer.from("notes"),
        "https://console.example",
      );

      assert.equal(file.contentType, "application/octet-stream");
      assert.equal((await service.list("test")).length, 2);
      assert.equal(await service.delete("test", logo._id), "deleted");
      assert.equal(await service.get(logo._id), null);
      assert.equal(
        (await db.collection("prospects").findOne({ _id: "test" as never }))
          ?.logoUrl,
        undefined,
      );

      await assert.rejects(
        service.upload(
          "test",
          "logo",
          "logo.svg",
          Buffer.from("<svg></svg>"),
          "https://console.example",
        ),
        /Logos must/,
      );

      await assert.rejects(
        service.upload(
          "missing",
          "logo",
          "logo.png",
          png,
          "https://console.example",
        ),
        /not found/,
      );
    } finally {
      await db.dropDatabase();
      await client.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      for (const name of names) {
        if (old[name] === undefined) delete process.env[name];
        else process.env[name] = old[name];
      }
    }
  },
);
