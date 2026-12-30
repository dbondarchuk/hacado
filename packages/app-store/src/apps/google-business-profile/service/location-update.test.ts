import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { test } from "node:test";
import { updateLocationData } from "./location-update";
import GoogleBusinessProfileConnectedApp from "./service";

function fixture() {
  const stored: Record<string, any> = {
    _id: "app",
    organizationId: "org",
    data: { locationName: "locations/old", autoPushHours: false },
  };

  const props = {
    organizationId: "org",
    getDbConnection: async () => ({
      collection: () => ({
        updateOne: async (filter: any, update: any) => {
          if (
            filter._id !== stored._id ||
            filter.organizationId !== stored.organizationId ||
            filter["data.locationName"] !== stored.data.locationName
          ) {
            return { matchedCount: 0 };
          }

          for (const [key, value] of Object.entries(update.$set ?? {})) {
            stored.data[key.slice(5)] = value;
          }

          for (const key of Object.keys(update.$unset ?? {})) {
            delete stored.data[key.slice(5)];
          }

          return { matchedCount: 1 };
        },
      }),
    }),
    services: {
      connectedAppsService: {
        getAppsData: async () => [structuredClone(stored)],
      },
    },
  } as unknown as IConnectedAppProps;

  return { stored, props };
}

test("location updates are atomic and preserve unrelated fields", async () => {
  const { stored, props } = fixture();
  const old = structuredClone(stored) as ConnectedAppData;
  stored.data.locationName = "locations/new";
  assert.equal(await updateLocationData(props, old, { reviews: [] }), false);
  assert.deepEqual(stored.data, {
    locationName: "locations/new",
    autoPushHours: false,
  });

  const current = structuredClone(stored) as ConnectedAppData;
  assert.equal(
    await updateLocationData(props, current, {
      reviews: [],
      reviewsUnavailableReason: undefined,
    }),
    true,
  );

  assert.equal(stored.data.autoPushHours, false);
  assert.deepEqual((stored.data as Record<string, unknown>).reviews, []);
});

test("metadata without a place ID is cached and retried after the TTL", async () => {
  const { stored, props } = fixture();
  const app = new GoogleBusinessProfileConnectedApp(props) as any;
  let requests = 0;
  app.getApiClient = async () => ({
    getLocation: async () => {
      requests++;
      return { metadata: {} };
    },
  });

  let data = structuredClone(stored);
  data = await app.ensureLocationMetadata(data);
  await app.ensureLocationMetadata(data);
  assert.equal(requests, 1);
  data.data.locationMetadataCheckedAt = new Date(
    Date.now() - 61 * 60 * 1000,
  ).toISOString();

  await app.ensureLocationMetadata(data);
  assert.equal(requests, 2);
});
