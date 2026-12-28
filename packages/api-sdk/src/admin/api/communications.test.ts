import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getCommunicationResourceDefinitions,
  listCommunicationResourceOptions,
} from "./communications";

test("discovers and selects app resources for the communication target without parsing revisions as dates", async (context) => {
  const bodies: unknown[] = [];
  const revision = "2026-01-01T00:00:00.000Z";
  context.mock.method(
    globalThis,
    "fetch",
    async (_url: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json(
        bodies.length === 1
          ? { definitions: [] }
          : {
              items: [
                {
                  value: "id",
                  label: "Item",
                  binding: {
                    provider: "app:a",
                    asset: "app:a:item",
                    resourceId: "id",
                    revision,
                  },
                  arguments: {},
                },
              ],
              hasMore: false,
            },
      );
    },
  );

  const target = { appointmentId: "appointment" };
  await getCommunicationResourceDefinitions(target);
  const options = await listCommunicationResourceOptions(
    target,
    "app:a",
    "app:a:item",
    1,
  );

  assert.equal(options.items[0]?.binding.revision, revision);
  assert.deepEqual(bodies, [
    target,
    { ...target, provider: "app:a", asset: "app:a:item", page: 1 },
  ]);
});
