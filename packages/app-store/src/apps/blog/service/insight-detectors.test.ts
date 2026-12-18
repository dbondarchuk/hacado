import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import { it } from "node:test";
import { blogInsightDetectors } from "./insight-detectors";

const now = new Date("2026-06-15T15:00:00Z");
const app = {
  _id: "blog-install",
  name: "blog",
  organizationId: "org",
} as ConnectedAppData;

function detector(posts: Record<string, unknown>[]) {
  return blogInsightDetectors(app, {
    getDbConnection: async () => ({
      collection: (name: string) => {
        assert.equal(name, "blog-posts");
        return {
          find: (filter: Record<string, unknown>) => ({
            sort: () => ({
              limit: () => ({
                toArray: async () =>
                  posts
                    .filter(
                      (post) =>
                        post.organizationId === filter.organizationId &&
                        post.appId === filter.appId &&
                        post.isPublished === filter.isPublished &&
                        +(post.publicationDate as Date) <= +now,
                    )
                    .sort(
                      (a, b) =>
                        +(b.publicationDate as Date) -
                        +(a.publicationDate as Date),
                    )
                    .slice(0, 1),
              }),
            }),
          }),
        };
      },
    }),
  } as unknown as IConnectedAppProps)[0]!;
}

const context = {
  organizationId: app.organizationId,
  services: {} as IServicesContainer,
  now,
};

it("finds stale published content for its own installation and organization", async () => {
  const old = {
    appId: app._id,
    organizationId: app.organizationId,
    title: "Last article",
    isPublished: true,
    publicationDate: new Date(+now - 40 * 86400000),
  };

  const posts = [
    old,
    { ...old, appId: "another-install", publicationDate: now },
    { ...old, organizationId: "another-org", publicationDate: now },
    { ...old, isPublished: false, publicationDate: now },
    { ...old, publicationDate: new Date(+now + 86400000) },
  ];

  const findings = await detector(posts).detect(context);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]!.facts.name?.value, old.title);
  assert.deepEqual(findings[0]!.appIds, [app._id]);
  assert.deepEqual(findings[0]!.actions[0]!.assets, [`app:${app._id}:post`]);
});

it("stays quiet for an empty blog or a recent published article", async () => {
  assert.deepEqual(await detector([]).detect(context), []);
  assert.deepEqual(
    await detector([
      {
        appId: app._id,
        organizationId: app.organizationId,
        isPublished: true,
        publicationDate: new Date(+now - 7 * 86400000),
      },
    ]).detect(context),
    [],
  );
});
