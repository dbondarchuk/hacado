import {
  appointmentEventSchema,
  appointmentOptionSchema,
  appointmentPackageStatuses,
  appointmentStatuses,
  syncedPaymentAssignablePaymentTypes,
} from "@hacado/types/booking";
import { dayScheduleSchema } from "@hacado/types/configuration/schedule";
import { customerSchema } from "@hacado/types/customers";
import { pageContentSchema } from "@hacado/types/pages";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { z } from "zod";
import { buildApiSectionDocument } from "../../components/admin-api-reference-data";
import {
  buildAdminOpenApi,
  discoverAdminRoutes,
  readHttpMethods,
} from "./contract";
import { parseRouteSource, readJsDocContract } from "./jsdoc";
import { getApiSections, planApiReferencePages } from "./pages.mjs";

const repository = resolve(__dirname, "../../..");
const document = buildAdminOpenApi();

function schemaVariants(value: any, seen = new Set<string>()): any[] {
  if (!value || typeof value !== "object") return [];
  if (value.$ref?.startsWith("#/")) {
    if (seen.has(value.$ref)) return [];
    const next = new Set(seen).add(value.$ref);
    const target = value.$ref
      .slice(2)
      .split("/")
      .reduce(
        (current: any, key: string) =>
          current[key.replace(/~1/g, "/").replace(/~0/g, "~")],
        document,
      );
    return schemaVariants(target, next);
  }
  return [
    value,
    ...["allOf", "anyOf", "oneOf"].flatMap((key) =>
      (value[key] ?? []).flatMap((item: any) => schemaVariants(item, seen)),
    ),
  ];
}

test("published OpenAPI matches the generated contract", () => {
  const published = JSON.parse(
    readFileSync(resolve(repository, "docs/public/openapi/admin/schema.json"), "utf8"),
  );
  assert.deepEqual(published, JSON.parse(JSON.stringify(document)));
  assert.equal(document.openapi, "3.1.0");
  assert.deepEqual(document.security, [{ apiToken: [] }]);
  assert.equal(document.components.securitySchemes.apiToken.name, "X-API-Key");
});

test("every admin route and HTTP method is represented", () => {
  const routes = discoverAdminRoutes();
  const covered = new Set<string>();
  const operationIds = new Set<string>();
  const methods = new Set([
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "head",
    "options",
  ]);
  for (const operations of Object.values(document.paths)) {
    const file = resolve(
      repository,
      operations["x-hacado-route-file"] as string,
    );
    covered.add(file);
    const exported = readHttpMethods(file);
    for (const [method, value] of Object.entries(operations)) {
      if (!methods.has(method)) continue;
      assert.ok(exported.includes(method.toUpperCase()));
      const operation = value as {
        operationId: string;
        "x-hacado-contract-status"?: string;
        summary?: string;
      };
      assert.ok(!operationIds.has(operation.operationId));
      operationIds.add(operation.operationId);
      if (operation["x-hacado-contract-status"] === "incomplete") {
        assert.match(operation.summary ?? "", /^\[Incomplete\]/);
      }
    }
  }
  assert.deepEqual(covered, new Set(routes.map(({ file }) => file)));
  assert.ok(operationIds.has("listAppointments"));
  assert.ok(operationIds.has("createCustomer"));
});

test("every route documents each handler in JSDoc", () => {
  for (const route of discoverAdminRoutes()) {
    const file = resolve(dirname(route.file), "openapi.ts");
    assert.ok(!existsSync(file), `Obsolete sidecar: ${file}`);
    const documented = readJsDocContract(parseRouteSource(route.file));
    assert.deepEqual(
      Object.keys(documented.openApi)
        .filter((method) => method !== "parameters")
        .map((method) => method.toUpperCase())
        .sort(),
      route.methods,
    );
  }
});

test("the service JSDoc uses the actual request validator", () => {
  const operation = document.paths["/api/catalog/services"].post as {
    requestBody: { content: { "application/json": { schema: unknown } } };
  };
  assert.deepEqual(operation.requestBody.content["application/json"].schema, {
    $ref: "#/components/schemas/CatalogServiceInput",
  });
  const { $schema: _schema, ...expected } = z.toJSONSchema(
    appointmentOptionSchema,
    {
      io: "input",
      unrepresentable: ({ zodSchema }) =>
        zodSchema._zod.def.type === "date"
          ? { type: "string", format: "date-time" }
          : "throw",
    },
  );
  assert.deepEqual(document.components.schemas.CatalogServiceInput, expected);
});

test("route contracts retain enums from runtime validators", () => {
  const packageStatus = document.paths["/api/packages/{id}/status"].post as {
    requestBody: {
      content: {
        "application/json": {
          schema: { properties: { status: { enum: string[] } } };
        };
      };
    };
  };
  assert.deepEqual(
    packageStatus.requestBody.content["application/json"].schema.properties
      .status.enum,
    [...appointmentPackageStatuses],
  );
  const syncedAction = document.paths["/api/synced-payments/{id}/{action}"]
    .post as {
    requestBody: {
      content: {
        "application/json": {
          schema: { properties: { paymentType: { enum: string[] } } };
        };
      };
    };
  };
  assert.deepEqual(
    syncedAction.requestBody.content["application/json"].schema.properties
      .paymentType.enum,
    [...syncedPaymentAssignablePaymentTypes],
  );
});

test("schedule responses document date-keyed shifts", () => {
  const schedule = (document.paths["/api/schedule"].get as any).responses["200"]
    .content["application/json"];
  assert.equal(schedule.schema.type, "object");
  assert.deepEqual(schedule.schema.additionalProperties, {
    $ref: "#/components/schemas/ScheduleDay",
  });
  assert.deepEqual(schedule.example, {
    "2026-01-05": [{ start: "09:00", end: "17:00" }],
    "2026-01-06": [],
  });
  for (const shifts of Object.values(schedule.example)) {
    assert.equal(dayScheduleSchema.safeParse(shifts).success, true);
  }
  const { $schema: _schema, ...expected } = z.toJSONSchema(dayScheduleSchema, {
    io: "input",
  });
  assert.deepEqual(document.components.schemas.ScheduleDay, expected);
  const calendar = (document.paths["/api/calendar"].get as any).responses["200"]
    .content["application/json"].schema.properties.schedule;
  assert.deepEqual(calendar.additionalProperties, {
    $ref: "#/components/schemas/ScheduleDay",
  });
});

test("page responses describe stored and list models", () => {
  for (const [path, component, omitted, added] of [
    ["/api/pages", "Page", "content", "url"],
    ["/api/pages/headers", "PageHeader", "menu", "usedCount"],
    ["/api/pages/footers", "PageFooter", "content", "usedCount"],
  ] as const) {
    const list = (document.paths[path].get as any).responses["200"].content[
      "application/json"
    ].schema.properties.items.items;
    assert.deepEqual(list, {
      $ref: `#/components/schemas/${component}ListResponse`,
    });
    const listSchema = document.components.schemas[
      `${component}ListResponse`
    ] as any;
    const detailSchema = document.components.schemas[
      `${component}Response`
    ] as any;
    for (const field of ["_id", "organizationId", "updatedAt"]) {
      assert.ok(listSchema.properties[field], `${component}: ${field}`);
      assert.ok(detailSchema.properties[field], `${component}: ${field}`);
    }
    assert.ok(listSchema.properties[added]);
    assert.ok(!listSchema.properties[omitted]);
    assert.ok(detailSchema.properties[omitted]);
    assert.equal(detailSchema.properties.updatedAt.format, "date-time");
    for (const [method, status, route] of [
      ["post", "201", path],
      ["get", "200", `${path}/{id}`],
      ["delete", "200", `${path}/{id}`],
    ]) {
      const response = (document.paths[route][method] as any).responses[status]
        .content["application/json"].schema;
      assert.deepEqual(response, {
        $ref: `#/components/schemas/${component}Response`,
      });
    }
  }
});

test("catalog and discount responses include stored record fields", () => {
  for (const [path, component] of [
    ["/api/catalog/services", "CatalogService"],
    ["/api/catalog/addons", "CatalogAddon"],
    ["/api/catalog/fields", "CatalogField"],
    ["/api/discounts", "Discount"],
  ] as const) {
    const schema = (document.paths[path].get as any).responses["200"].content[
      "application/json"
    ].schema.properties.items.items;
    assert.deepEqual(schema, {
      $ref: `#/components/schemas/${component}Response`,
    });
    const record = document.components.schemas[`${component}Response`] as any;
    const variants = schemaVariants(record);
    for (const field of ["_id", "organizationId", "updatedAt", "name"]) {
      assert.ok(
        variants.some((variant) => variant.properties?.[field]),
        `${component}: ${field}`,
      );
    }
    for (const [method, status, route] of [
      ["post", "201", path],
      ["get", "200", `${path}/{id}`],
      ["delete", "200", `${path}/{id}`],
    ]) {
      assert.deepEqual(
        (document.paths[route][method] as any).responses[status].content[
          "application/json"
        ].schema,
        { $ref: `#/components/schemas/${component}Response` },
      );
    }
  }
});

test("payment and member responses use their runtime enums", async () => {
  const booking = await import("@hacado/types/booking");
  const users = await import("@hacado/types/users");
  const payment = document.components.schemas.PaymentResponse as any;
  for (const [field, expected] of [
    ["status", booking.paymentStatus],
    ["method", booking.paymentMethods],
    ["type", booking.paymentType],
  ] as const) {
    const enums = schemaVariants(payment)
      .flatMap((variant) => schemaVariants(variant.properties?.[field]))
      .flatMap(
        (variant) =>
          variant.enum ?? (variant.const === undefined ? [] : [variant.const]),
      );
    assert.deepEqual([...new Set(enums)].sort(), [...expected].sort());
  }
  const member = document.components.schemas.MemberResponse as any;
  assert.deepEqual(
    schemaVariants(member.properties.role)[0].enum.sort(),
    [...users.USER_ROLES].sort(),
  );
  assert.deepEqual(
    schemaVariants(member.properties.status)[0].enum.sort(),
    [...users.MEMBER_STATUSES].sort(),
  );
  for (const path of ["/api/users/me", "/api/teams/members/{id}/profile"]) {
    for (const method of ["get", "patch"]) {
      assert.deepEqual(
        (document.paths[path][method] as any).responses["200"].content[
          "application/json"
        ].schema,
        { $ref: "#/components/schemas/MemberResponse" },
      );
    }
  }
});

test("calendar, asset and package responses expose their distinct shapes", () => {
  const calendar = document.components.schemas.CalendarEventResponse as any;
  const events = schemaVariants(calendar);
  assert.ok(
    events.some((event) => event.properties?.uid && event.properties?.title),
  );
  assert.ok(
    events.some(
      (event) => event.properties?.customerId && event.properties?.status,
    ),
  );
  const asset = document.components.schemas.AssetResponse as any;
  assert.ok(asset.required.includes("filename"));
  assert.equal(asset.properties.uploadedAt.format, "date-time");
  const uploaded = document.components.schemas.UploadedAssetResponse as any;
  for (const field of ["url", "source"])
    assert.ok(
      schemaVariants(uploaded).some((item) => item.properties?.[field]),
    );
  const customerPackage = document.components.schemas
    .CustomerPackageResponse as any;
  const packageFields = schemaVariants(customerPackage).find(
    (item) => item.properties?.remainingByItem,
  ).properties;
  assert.equal(
    schemaVariants(packageFields.remainingByItem)[0].additionalProperties.type,
    "number",
  );
  const packageItem = schemaVariants(packageFields.items.items)[0];
  assert.equal(packageItem.properties.credits.type, "number");
});

test("configuration responses include every configuration area and the unset value", async () => {
  const { configurationSchemaMap } = await import(
    "@hacado/types/configuration"
  );
  const operation = document.paths["/api/configuration/{configuration}"]
    .get as any;
  const schema = operation.responses["200"].content["application/json"].schema;
  assert.deepEqual(
    schema.anyOf[0].anyOf,
    Object.keys(configurationSchemaMap).map((name) => ({
      $ref: `#/components/schemas/Configuration_${name}`,
    })),
  );
  assert.deepEqual(schema.anyOf[1], { type: "object", maxProperties: 0 });
});

test("insight and appointment history responses describe their known details", () => {
  const detail = schemaVariants(document.components.schemas.InsightApiResponse)
    .find((schema) => schema.properties?.preparationSummary);
  assert.ok(detail);
  const summary = schemaVariants(detail.properties.preparationSummary)[0];
  assert.deepEqual([...summary.required].sort(), ["preparing", "readyAssets"]);
  const actions = schemaVariants(detail.properties.appActions.items);
  for (const field of ["id", "kind", "appId", "appActionId"])
    assert.ok(actions.some((action) => action.required?.includes(field)));
  assert.ok(!detail.required.includes("materialStatus"));
  const operation = (document.paths["/api/avo/insights"].post as any).responses;
  const accepted = schemaVariants(operation["202"].content["application/json"].schema)[0];
  assert.ok(schemaVariants(accepted.properties.preparations.items).some((value) => value.properties?.asset));
  const history = (document.paths["/api/appointments/{id}/history"].get as any)
    .responses["200"].content["application/json"].schema.properties.items.items;
  const entries = schemaVariants(history);
  assert.ok(entries.some((entry) => entry.properties?.appointmentId && entry.properties?.data));
  const details = entries.flatMap((entry) => schemaVariants(entry.properties?.data));
  const status = details.find((value) => value.properties?.oldStatus).properties.oldStatus;
  assert.deepEqual(schemaVariants(status)[0].enum.sort(), [...appointmentStatuses].sort());
});

test("open page content has a named, representative example", () => {
  for (const name of ["PageInput", "PageResponse", "PageFooterInput", "PageFooterResponse"]) {
    const content = (document.components.schemas[name] as any).properties.content;
    assert.equal(content.title, "PageContent");
    assert.match(content.description, /page-builder document/);
    assert.equal(content.examples[0].type, "PageLayout");
    assert.ok(pageContentSchema.safeParse(content.examples[0]).success);
  }
});

test("request and response object schemas retain meaningful names", () => {
  const page = document.paths["/api/pages"].post as any;
  assert.equal(page.requestBody.content["application/json"].schema.$ref, "#/components/schemas/PageInput");
  assert.equal(page.responses["201"].content["application/json"].schema.$ref, "#/components/schemas/PageResponse");
  const list = (document.paths["/api/pages"].get as any).responses["200"].content["application/json"].schema;
  assert.match(list.title, /Response200$/);
  const booking = document.components.schemas.GetAppointmentOptionsResponse as any;
  assert.ok(booking.properties.fieldsSchema.additionalProperties.anyOf.length > 0);
  const builder = schemaVariants(document.components.schemas.BuilderAIChatInput).find((value) => value.properties?.document);
  assert.ok(builder);
  assert.ok(schemaVariants(builder.properties.document).some((value) => value.properties?.type && value.properties?.data));
});

test("every operation is reviewed and all local schema references resolve", () => {
  const methods = new Set([
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "head",
    "options",
  ]);
  for (const [path, item] of Object.entries(document.paths)) {
    for (const [method, value] of Object.entries(item)) {
      if (!methods.has(method)) continue;
      const operation = value as Record<string, unknown>;
      assert.notEqual(
        operation["x-hacado-contract-status"],
        "incomplete",
        `${method} ${path}`,
      );
      assert.doesNotMatch(
        JSON.stringify(operation.responses),
        /Response details have not yet been documented/,
      );
    }
  }
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) return void value.forEach(visit);
    for (const [key, child] of Object.entries(value)) {
      if (
        key === "$ref" &&
        typeof child === "string" &&
        child.startsWith("#/")
      ) {
        let target: unknown = document;
        for (const segment of child.slice(2).split("/")) {
          const name = segment.replace(/~1/g, "/").replace(/~0/g, "~");
          assert.ok(
            target && typeof target === "object" && name in target,
            `Missing reference ${child}`,
          );
          target = (target as Record<string, unknown>)[name];
        }
      }
      visit(child);
    }
  };
  visit(document.paths);
  visit(document.components.schemas);
});

test("discovery rejects missing contracts and mismatched methods", () => {
  const root = mkdtempSync(resolve(tmpdir(), "hacado-openapi-"));
  try {
    const route = resolve(root, "example");
    mkdirSync(route);
    writeFileSync(
      resolve(route, "route.ts"),
      "export const GET = () => {}; export const POST = () => {};",
    );
    assert.throws(
      () => discoverAdminRoutes(root),
      /Missing @openapi documentation/,
    );
    writeFileSync(
      resolve(route, "openapi.ts"),
      "export const openApi = { get: { responses: {} } };",
    );
    assert.throws(
      () => discoverAdminRoutes(root),
      /OpenAPI documentation belongs in route.ts/,
    );
  } finally {
    rmSync(resolve(root, "example", "openapi.ts"), { force: true });
    rmSync(resolve(root, "example", "route.ts"), { force: true });
    rmdirSync(resolve(root, "example"));
    rmdirSync(root);
  }
});

test("authentication and catch-all routes retain their special handling", () => {
  const paths = document.paths;
  const appointments = paths["/api/appointments"].get as { security: unknown };
  assert.deepEqual(appointments.security, [
    { apiToken: [] },
    { sessionCookie: [] },
    { secureSessionCookie: [] },
  ]);
  const auth = paths["/api/auth/{all}"].get as { security: unknown };
  assert.deepEqual(auth.security, [
    {},
    { sessionCookie: [] },
    { secureSessionCookie: [] },
  ]);
  const health = paths["/health"].get as { security: unknown };
  assert.deepEqual(health.security, []);
  assert.equal(paths["/api/auth/{all}"]["x-nextjs-catchall"], "all");
  assert.ok(paths["/assets"]);
  assert.ok(paths["/assets/{slug}"]);
});

test("customer request schema is generated from the runtime validator", () => {
  const input = (document.paths["/api/customers"].post as any).requestBody
    .content["application/json"].example;
  assert.equal(customerSchema.safeParse(input).success, true);
  assert.match(
    JSON.stringify(document.components.schemas.CustomerInput),
    /"requireDeposit"/,
  );
  assert.deepEqual(
    (document.paths["/api/customers"].post as any).requestBody.content[
      "application/json"
    ].schema,
    {
      $ref: "#/components/schemas/CustomerInput",
    },
  );
});

test("the multipart appointment example matches the runtime validator", () => {
  const body = (document.paths["/api/appointments"].post as any).requestBody
    .content["multipart/form-data"];
  const input = JSON.parse(body.schema.properties.appointment.example);
  assert.equal(appointmentEventSchema.safeParse(input).success, true);
  assert.deepEqual(body.schema.properties.appointment.contentSchema, {
    $ref: "#/components/schemas/AppointmentInput",
  });
});

test("reviewed routes expose runtime request schemas and access requirements", () => {
  const promotion = document.paths["/api/discounts"].post as {
    description: string;
    requestBody: { content: Record<string, { schema: { $ref: string } }> };
    responses: Record<string, unknown>;
  };
  assert.match(promotion.description, /discount create permission/);
  assert.equal(
    promotion.requestBody.content["application/json"].schema.$ref,
    "#/components/schemas/DiscountInput",
  );
  assert.ok(promotion.responses["402"]);
  assert.ok(document.components.schemas.DiscountInput);
  assert.ok(document.components.schemas.PageInput);
  assert.ok(document.components.schemas.CatalogServiceInput);
  const giftCheck = document.paths["/api/gift-cards/check"].get as {
    responses: {
      "200": { content: { "application/json": { schema: { type: string } } } };
    };
  };
  assert.equal(
    giftCheck.responses["200"].content["application/json"].schema.type,
    "boolean",
  );
  const sensitive = document.paths["/api/auth/sensitive-action/confirm"]
    .post as { security: unknown };
  assert.deepEqual(sensitive.security, [
    { sessionCookie: [] },
    { secureSessionCookie: [] },
  ]);
});

test("each reference section contains its own operations and shared schemas", () => {
  for (const { name: section } of document.tags) {
    const filtered = buildApiSectionDocument(section);
    assert.equal(filtered.tags.length, 1);
    assert.equal(filtered.tags[0].name, section);
    assert.ok(Object.keys(filtered.paths).length > 0);
    assert.deepEqual(filtered.components.securitySchemes, document.components.securitySchemes);
    for (const [name, schema] of Object.entries(filtered.components.schemas)) {
      assert.ok(JSON.stringify(schema) === JSON.stringify((document.components.schemas as Record<string, unknown>)[name]));
    }
    const checkRefs = (value: unknown) => {
      if (Array.isArray(value)) return void value.forEach(checkRefs);
      if (!value || typeof value !== "object") return;
      for (const [key, child] of Object.entries(value)) {
        if (key === "$ref" && typeof child === "string" && child.startsWith("#/")) {
          let target: any = filtered;
          for (const segment of child.slice(2).split("/")) {
            const name = segment.replace(/~1/g, "/").replace(/~0/g, "~");
            assert.ok(target && typeof target === "object" && name in target, `${section}: ${child}`);
            target = target[name];
          }
        }
        checkRefs(child);
      }
    };
    checkRefs(filtered.paths);
    checkRefs(filtered.components.schemas);

    for (const pathItem of Object.values(filtered.paths)) {
      for (const [method, operation] of Object.entries(pathItem)) {
        if (
          ![
            "get",
            "post",
            "put",
            "patch",
            "delete",
            "head",
            "options",
          ].includes(method)
        )
          continue;
        assert.ok((operation as { tags: string[] }).tags.includes(section));
      }
    }
  }

  const appointments = buildApiSectionDocument("Appointments");
  assert.ok("/api/appointments/{id}" in appointments.paths);
  assert.ok(!("/api/customers" in appointments.paths));
  assert.ok("parameters" in appointments.paths["/api/appointments/{id}"]);
});

test("reference pages and navigation follow the OpenAPI operations", () => {
  const extended = {
    ...document,
    tags: [
      ...document.tags,
      { name: "Example Widgets", description: "Manage example widgets." },
    ],
    paths: {
      ...document.paths,
      "/api/example-widgets": { get: { tags: ["Example Widgets"] } },
      "/api/untagged": { get: {} },
    },
  };
  const pages = planApiReferencePages(extended);
  assert.match(
    pages.get("example-widgets.mdx") ?? "",
    /section=\{"Example Widgets"\}/,
  );
  assert.match(
    pages.get("_meta.ts") ?? "",
    /"example-widgets": "Example Widgets"/,
  );
  assert.match(pages.get("other.mdx") ?? "", /section=\{"Other"\}/);
  assert.throws(
    () =>
      getApiSections({
        tags: [],
        paths: { "/a": { get: { tags: ["Tokens"] } } },
      }),
    /conflicting/,
  );
  assert.throws(
    () =>
      getApiSections({
        tags: [],
        paths: { "/a": { get: { tags: ["Gift Cards", "gift-cards"] } } },
      }),
    /conflicting/,
  );
});
