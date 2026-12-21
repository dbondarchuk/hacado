import { appointmentOptionSchema } from "@hacado/types/booking";
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { z } from "zod";
import { discoverAdminRoutes, readHttpMethods } from "./contract";
import { parseRouteSource, readJsDocContract } from "./jsdoc";

const response = `responses:\n *   "200":\n *     description: Success`;
function fixture(
  t: { after: (fn: () => void) => void },
  source: string,
  sidecar?: string,
) {
  const root = mkdtempSync(resolve(tmpdir(), "hacado-jsdoc-"));
  const dir = resolve(root, "example");
  mkdirSync(dir);
  const file = resolve(dir, "route.ts");
  const contract = resolve(dir, "openapi.ts");
  writeFileSync(file, source);
  if (sidecar !== undefined) writeFileSync(contract, sidecar);
  t.after(() => {
    rmSync(contract, { force: true });
    rmSync(file, { force: true });
    rmdirSync(dir);
    rmdirSync(root);
  });
  return { root, file };
}

test("comments document exported handlers without importing the route", (t) => {
  const { root, file } = fixture(
    t,
    `
import { appointmentOptionSchema as input } from "@hacado/types/booking";
throw new Error("route module must not run");
/** @openapi
 * summary: Create a service
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         x-zod-schema: input
 *         x-zod-component: ServiceInput
 *         description: Service request
 * ${response}
 */
export const POST = async () => new Response();
/** @openapi
 * ${response}
 */
export async function GET() { return new Response(); }
`,
  );
  const [route] = discoverAdminRoutes(root);
  assert.deepEqual(readHttpMethods(file), ["GET", "POST"]);
  const post = route.contract.openApi.post as {
    requestBody: { content: { "application/json": { schema: unknown } } };
  };
  assert.deepEqual(post.requestBody.content["application/json"].schema, {
    $ref: "#/components/schemas/ServiceInput",
    description: "Service request",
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
  assert.deepEqual(route.contract.schemas?.ServiceInput, expected);
});

test("shared components and enums are resolved from runtime exports", (t) => {
  const { file } = fixture(
    t,
    `/** @openapi
 * parameters:
 *   - name: status
 *     in: query
 *     schema:
 *       enum:
 *         x-hacado-import:
 *           module: "@hacado/types/booking"
 *           export: appointmentStatuses
 * ${response}
 * x-hacado-components:
 *   Service:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: appointmentOptionSchema
 * x-hacado-path-parameters:
 *   - name: id
 *     in: path
 *     required: true
 *     schema: { type: string }
 * x-hacado-tag-descriptions:
 *   Example: Example description.
 */
export function GET() {}`,
  );
  const contract = readJsDocContract(parseRouteSource(file));
  const operation = contract.openApi.get as any;
  assert.ok(operation.parameters[0].schema.enum.length > 0);
  assert.ok(contract.schemas.Service);
  assert.deepEqual(contract.tagDescriptions, {
    Example: "Example description.",
  });
  assert.equal((contract.openApi.parameters as any[])[0].name, "id");
  assert.ok(!JSON.stringify(operation).includes("x-hacado-"));
});

test("TypeScript types generate components without executing the handler", (t) => {
  const { root } = fixture(
    t,
    `
throw new Error("route module must not run");
/** @openapi
 * responses:
 *   "200":
 *     description: Member profile.
 *     content:
 *       application/json:
 *         schema:
 *           x-typescript-schema:
 *             module: "@hacado/types/users"
 *             export: OrganizationMember
 *           x-typescript-component: MemberProfile
 */
export function GET() {}`,
  );
  const [route] = discoverAdminRoutes(root);
  const response = (route.contract.openApi.get as any).responses["200"].content[
    "application/json"
  ].schema;
  assert.deepEqual(response, { $ref: "#/components/schemas/MemberProfile" });
  const schema = route.contract.schemas!.MemberProfile as any;
  assert.equal(schema.properties.name.type, "string");
  assert.equal(schema.properties.createdAt.format, "date-time");
  assert.ok(schema.required.includes("organizationId"));
});

test("TypeScript schema references must name an exported type", (t) => {
  for (const [module, exported, message] of [
    ["@/server", "Member", /must name an exported supported shared type/],
    ["@hacado/types/users", "NotARealType", /not an exported TypeScript type/],
    [
      "@hacado/types/users",
      "MEMBER_STATUSES",
      /not an exported TypeScript type/,
    ],
  ] as const) {
    const { file } = fixture(
      t,
      `/** @openapi
 * responses:
 *   "200":
 *     description: Success.
 *     content:
 *       application/json:
 *         schema:
 *           x-typescript-schema:
 *             module: "${module}"
 *             export: ${exported}
 */
export function GET() {}`,
    );
    assert.throws(() => readJsDocContract(parseRouteSource(file)), message);
  }
});

test("annotated re-exports are discovered without loading the exported module", (t) => {
  const { root } = fixture(
    t,
    `/** @openapi\n * ${response}\n */\nexport { handler as GET } from "./nonexistent";`,
  );
  const [route] = discoverAdminRoutes(root);
  assert.deepEqual(route.methods, ["GET"]);
  assert.ok(route.contract.openApi.get);
});

test("outdated sidecars are rejected", (t) => {
  const { root } = fixture(
    t,
    `/** @openapi\n * ${response}\n */\nexport const GET = () => {};`,
    `export const openApi = { get: { responses: { "200": { description: "Success" } } } };`,
  );
  assert.throws(
    () => discoverAdminRoutes(root),
    /OpenAPI documentation belongs in route.ts/,
  );
});

test("duplicate or missing method documentation fails", (t) => {
  const duplicate = fixture(
    t,
    `/** @openapi\n * ${response}\n * @openapi\n * ${response}\n */\nexport const GET = () => {};`,
  );
  assert.throws(
    () => discoverAdminRoutes(duplicate.root),
    /ambiguous @openapi/,
  );
  const missing = fixture(
    t,
    `/** @openapi\n * ${response}\n */\nexport const GET = () => {};\nexport const POST = () => {};`,
  );
  assert.throws(
    () => discoverAdminRoutes(missing.root),
    /OpenAPI methods do not match/,
  );
});

test("malformed or invalid comments fail clearly", (t) => {
  for (const [source, error] of [
    [
      `/** @openapi\n * responses: [\n */\nexport function GET() {}`,
      /invalid @openapi YAML/,
    ],
    [
      `/** @openapi\n * summary: Missing responses\n */\nexport function GET() {}`,
      /responses must be a nonempty object/,
    ],
    [
      `/** @openapi\n * responses:\n *   bananas:\n *     description: Invalid\n */\nexport function GET() {}`,
      /invalid response bananas/,
    ],
    [
      `/** @openapi\n * responses:\n *   "200": {}\n */\nexport function GET() {}`,
      /response 200 needs a description or \$ref/,
    ],
    [
      `/** @openapi\n * ${response}\n */\nexport const GET = () => {}, POST = () => {};`,
      /ambiguous @openapi/,
    ],
  ] as const) {
    const { file } = fixture(t, source);
    assert.throws(() => readJsDocContract(parseRouteSource(file)), error);
  }
});

test("schema references must resolve to supported runtime Zod imports", (t) => {
  const schema = (name: string) =>
    `/** @openapi\n * requestBody:\n *   content:\n *     application/json:\n *       schema:\n *         x-zod-schema: ${name}\n * ${response}\n */\nexport function POST() {}`;
  for (const [source, error] of [
    [schema("missing"), /must name a non-type named import/],
    [
      `import { value } from "@/server";\n${schema("value")}`,
      /supported shared schema package/,
    ],
    [
      `import { appointmentStatuses } from "@hacado/types/booking";\n${schema("appointmentStatuses")}`,
      /not an exported Zod schema/,
    ],
    [
      `import { appointmentOptionSchema } from "@hacado/types/booking";\n${schema("appointmentOptionSchema").replace("x-zod-schema:", "$ref: '#/components/schemas/Other'\n *         x-zod-schema:")}`,
      /x-zod-schema cannot be combined with \$ref/,
    ],
  ] as const) {
    const { file } = fixture(t, source);
    assert.throws(() => readJsDocContract(parseRouteSource(file)), error);
  }
});
