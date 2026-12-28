import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import test from "node:test";
import { loadPageSeoDemoArguments } from "./page-seo-demo-arguments";

test("collects examples from connected page SEO providers", async () => {
  const services = {
    connectedAppsService: {
      invokeAppsByScope: async (scope: string, callback: Function) => {
        assert.equal(scope, "page-seo-arguments-provider");
        return Promise.all([
          callback(
            { status: "connected" },
            {
              providePageSeoDemoArguments: async () => ({
                postTitle: "Example",
              }),
            },
          ),
          callback(
            { status: "failed" },
            { providePageSeoDemoArguments: async () => ({ hidden: true }) },
          ),
          callback({ status: "connected" }, {}),
        ]);
      },
    },
  } as unknown as Pick<IServicesContainer, "connectedAppsService">;

  assert.deepEqual(await loadPageSeoDemoArguments(services), {
    postTitle: "Example",
  });
});
