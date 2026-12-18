import { businessIndustryDefinitions } from "@hacado/types/utils";
import assert from "node:assert/strict";
import { test } from "node:test";
import { POST as manageDemos } from "../app/(console)/console/api/demos/[[...path]]/route";
import { GET as getOpenApi } from "../app/(console)/console/api/openapi.json/route";
import { prospectSiteSchema } from "./types";

test("serves the OpenAPI document anonymously while management remains protected", async () => {
  const response = await getOpenApi(
    new Request("https://console.example/api/openapi.json"),
  );

  assert.equal(response.status, 200);
  const document = await response.json();
  assert.equal(document.openapi, "3.1.0");
  assert.ok(document.security.length);
  assert.ok(document.paths["/demos"]);
  assert.ok(document.paths["/demos/{id}/draft"].delete);
  assert.ok(document.paths["/prospects"]);
  assert.ok(document.paths["/prospects/{id}/demos"]);
  assert.ok(document.paths["/prospects/{id}/services"]);
  assert.ok(document.paths["/prospects/{id}/outreach/generate"].post);
  assert.ok(document.paths["/prospects/{id}/services/{serviceId}"].patch);
  assert.ok(document.paths["/prospects/{id}"].patch);
  assert.ok(document.components.schemas.ProspectRecord.properties.message);
  assert.deepEqual(
    document.components.schemas.ProspectRecord.properties.status.enum,
    [
      "discovered",
      "messaged",
      "replied",
      "follow_up",
      "no_response",
      "declined",
      "converted",
    ],
  );

  assert.ok(
    document.components.schemas.ProspectRecord.properties.instagram_url,
  );

  assert.ok(
    document.components.schemas.ProspectRecord.properties.address.properties
      .streetAddress,
  );

  assert.equal(
    document.components.schemas.ProspectRecord.properties.business,
    undefined,
  );

  assert.equal(
    document.components.schemas.ProspectRecord.properties.internalLinks,
    undefined,
  );

  assert.ok(document.components.schemas.Demo.properties.settings);
  assert.equal(document.components.schemas.Demo.properties.brief, undefined);
  const industry =
    document.components.schemas.ProspectRecord.properties.industry;

  assert.deepEqual(
    industry["x-suggested-values"],
    businessIndustryDefinitions.map((item) => item.id),
  );

  assert.deepEqual(
    industry.enum,
    businessIndustryDefinitions.map((item) => item.id),
  );

  const group = document.components.schemas.ProspectService.properties.group;

  assert.equal(group.maxLength, 120);
  assert.ok(document.components.schemas.DemoSettings.properties.demoPayment);
  assert.equal(
    document.components.schemas.ProspectRecord.properties.testimonials
      .maxLength,
    4000,
  );

  assert.ok(group.description.includes("booking category"));
  assert.ok(industry.description.includes("shared business industry catalog"));
  assert.equal(
    prospectSiteSchema.safeParse({
      businessName: "Example",
      industry: "hair-salon",
      services: [{ name: "Service" }],
    }).success,
    true,
  );

  assert.ok(
    document.components.schemas.Demo.properties.slug.description.includes(
      "x-published-demo-url-template",
    ),
  );

  assert.ok(
    document.components.schemas.Demo.properties.slug.not.enum.includes(
      "console",
    ),
  );

  assert.ok(document["x-published-demo-url-template"].includes("{slug}."));
  assert.equal(
    document["x-local-demo-url-template"],
    "http://localhost:3010/{slug}",
  );

  assert.deepEqual(
    document.paths["/prospects/{id}/assets"].post.requestBody.content[
      "application/json"
    ].schema.properties.kind.enum,
    ["logo", "additional"],
  );

  const denied = await manageDemos(
    new Request("https://console.example/api/demos", { method: "POST" }),
    { params: Promise.resolve({ path: [] }) },
  );

  assert.equal(denied.status, 401);
});

test("documents the configured public demo domain, scheme and port", async () => {
  const previousDomain = process.env.DEMO_BASE_DOMAIN;
  const previousOrigin = process.env.CONSOLE_ORIGIN;
  const previousDemoOrigin = process.env.DEMO_ORIGIN;
  try {
    process.env.DEMO_BASE_DOMAIN = "demo.example.com";
    process.env.CONSOLE_ORIGIN = "https://console.demo.example.com:8443";
    delete process.env.DEMO_ORIGIN;
    const response = await getOpenApi(
      new Request("https://console.demo.example.com/api/openapi.json"),
    );

    const document = await response.json();
    assert.equal(
      document["x-published-demo-url-template"],
      "https://{slug}.demo.example.com:8443/",
    );

    process.env.CONSOLE_ORIGIN = "https://admin.other.example:8443";
    process.env.DEMO_ORIGIN = "http://demo.example.com:8080";
    const separate = await getOpenApi(
      new Request("https://admin.other.example/api/openapi.json"),
    );

    assert.equal(
      (await separate.json())["x-published-demo-url-template"],
      "http://{slug}.demo.example.com:8080/",
    );
  } finally {
    if (previousDomain === undefined) delete process.env.DEMO_BASE_DOMAIN;
    else process.env.DEMO_BASE_DOMAIN = previousDomain;

    if (previousOrigin === undefined) delete process.env.CONSOLE_ORIGIN;
    else process.env.CONSOLE_ORIGIN = previousOrigin;

    if (previousDemoOrigin === undefined) delete process.env.DEMO_ORIGIN;
    else process.env.DEMO_ORIGIN = previousDemoOrigin;
  }
});
