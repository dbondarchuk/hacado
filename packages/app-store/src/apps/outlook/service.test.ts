import type { IConnectedAppProps } from "@hacado/types/apps";
import { Client } from "@microsoft/microsoft-graph-client";
import { DateTime } from "luxon";
import assert from "node:assert/strict";
import { test } from "node:test";
import { OutlookConnectedApp } from "./service";

test("Outlook calendar requests preserve UTC and positive-offset timestamps", async () => {
  const graph = Client.init({ authProvider: (done) => done(null, "token") });
  const app = new OutlookConnectedApp({
    organizationId: "org",
  } as IConnectedAppProps);

  for (const offset of ["+00:00", "+05:30", "-05:00"]) {
    const start = DateTime.fromISO(`2026-12-18T05:00:00.000${offset}`, {
      setZone: true,
    });

    const end = start.plus({ days: 1 });
    let requestUrl = "";
    const client = {
      api(path: string) {
        const request = graph.api(path);
        request.get = async () => {
          requestUrl = (
            request as unknown as { buildFullUrl(): string }
          ).buildFullUrl();

          return { value: [], "@odata.count": 0 };
        };

        return request;
      },
    } as unknown as Client;

    await (
      app as unknown as {
        getEventsPaginated(
          client: Client,
          start: DateTime,
          end: DateTime,
          skip: number,
          top: number,
        ): Promise<unknown>;
      }
    ).getEventsPaginated(client, start, end, 0, 1000);

    const url = new URL(requestUrl);
    assert.equal(url.searchParams.get("startDateTime"), start.toISO());
    assert.equal(url.searchParams.get("endDateTime"), end.toISO());
    assert.equal(url.searchParams.get("$top"), "1000");
  }
});
