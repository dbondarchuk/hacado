import type { EventSource } from "@hacado/types/events";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addAppRequestSourceMetadata,
  getAppRequestSource,
  runWithAppRequestSource,
} from "./app-request-source";
import { BullMQEventService } from "./bullmq-event-service";

const source: EventSource = {
  actor: "member",
  actorId: "member-a",
  apiKey: { id: "key-a", name: "Integration", preview: "hac_abc" },
  ip: "192.0.2.1",
};

test("app events inherit API attribution only for the same member and organization", async () => {
  await runWithAppRequestSource("org-a", source, async () => {
    await Promise.resolve();
    assert.deepEqual(getAppRequestSource("org-a"), source);
    assert.equal(getAppRequestSource("org-b"), undefined);
    assert.deepEqual(
      addAppRequestSourceMetadata("org-a", {
        actor: "member",
        actorId: "member-a",
      }),
      source,
    );

    assert.deepEqual(
      addAppRequestSourceMetadata("org-b", {
        actor: "member",
        actorId: "member-a",
      }),
      { actor: "member", actorId: "member-a" },
    );

    assert.deepEqual(
      addAppRequestSourceMetadata("org-a", {
        actor: "member",
        actorId: "member-b",
      }),
      { actor: "member", actorId: "member-b" },
    );

    assert.deepEqual(
      addAppRequestSourceMetadata("org-a", { actor: "system" }),
      { actor: "system" },
    );
  });

  assert.equal(getAppRequestSource("org-a"), undefined);

  assert.deepEqual(
    addAppRequestSourceMetadata("org-a", {
      actor: "member",
      actorId: "member-a",
    }),
    { actor: "member", actorId: "member-a" },
  );
});

test("concurrent app requests keep token attribution separate", async () => {
  const other: EventSource = {
    actor: "member",
    actorId: "member-a",
    apiKey: { id: "key-b", name: null, preview: null },
  };

  const result = await Promise.all(
    [source, other].map((eventSource) =>
      runWithAppRequestSource("org-a", eventSource, async () => {
        await new Promise<void>((resolve) => setImmediate(resolve));
        return addAppRequestSourceMetadata("org-a", {
          actor: "member",
          actorId: "member-a",
        });
      }),
    ),
  );

  assert.equal(result[0].actor === "member" && result[0].apiKey?.id, "key-a");
  assert.equal(result[1].actor === "member" && result[1].apiKey?.id, "key-b");
});

test("queued app activity retains the token preview and member attribution", async () => {
  let queued: any;
  const service: any = Object.create(BullMQEventService.prototype);
  service.organizationId = "org-a";
  service.config = { queues: { events: { name: "events" } } };
  service.loggerFactory = () => ({ info() {} });
  service.getQueue = () => ({
    add: async (_name: string, data: unknown) => {
      queued = data;
    },
  });

  await runWithAppRequestSource("org-a", source, () =>
    service.emit(
      "blog.post.created",
      { id: "post" },
      { actor: "member", actorId: "member-a" },
    ),
  );

  assert.equal(queued.source.actorId, "member-a");
  assert.deepEqual(queued.source.apiKey, {
    id: "key-a",
    name: "Integration",
    preview: "hac_abc",
  });
});
