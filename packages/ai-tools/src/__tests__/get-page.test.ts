import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import { it } from "node:test";
import { executePlatformTool } from "../platform/execute";

it("loads saved page content through the scoped page service", async () => {
  const content = { blocks: [{ type: "Text", value: "Reference" }] };
  let requestedId = "";
  const services = {
    pagesService: {
      getPage: async (id: string) => {
        requestedId = id;
        return id === "page-1"
          ? {
              _id: id,
              organizationId: "org",
              title: "Draft",
              slug: "draft",
              published: false,
              content,
            }
          : null;
      },
    },
  } as unknown as IServicesContainer;

  const result = (await executePlatformTool(
    "platform_getPage",
    { pageId: " page-1 " },
    services,
  )) as Record<string, unknown>;

  assert.equal(requestedId, "page-1");
  assert.deepEqual(result.content, content);
  assert.equal(result.published, false);
  assert.equal("organizationId" in result, false);
  assert.deepEqual(
    await executePlatformTool(
      "platform_getPage",
      { pageId: "missing" },
      services,
    ),
    { available: false, error: "Page not found", pageId: "missing" },
  );

  assert.deepEqual(
    await executePlatformTool("platform_getPage", {}, services),
    { available: false, error: "pageId is required" },
  );
});
