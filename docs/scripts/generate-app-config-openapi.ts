import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import ts from "typescript";
import { parse } from "yaml";
import { z } from "zod";
import { typeScriptSchema } from "./admin-openapi/typescript-schema";

const appsRoot = resolve(__dirname, "../../packages/app-store/src/apps");
const publicDir = resolve(__dirname, "../public");
const requireModule = createRequire(__filename);
const check = process.argv.includes("--check");
const status = typeScriptSchema(
  { module: "@hacado/types/apps", export: "ConnectedAppStatusWithText" },
  __filename,
);
function relocate(value: any, component: string): any {
  if (Array.isArray(value)) return value.map((v) => relocate(v, component));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [
      k,
      k === "$ref" && typeof v === "string" && v.startsWith("#/$defs/")
        ? `#/components/schemas/${component}/${v.slice(2)}`
        : relocate(v, component),
    ]),
  );
}
for (const app of readdirSync(appsRoot)) {
  const service = resolve(appsRoot, app, "service.ts");
  if (!existsSync(service)) continue;
  const text = readFileSync(service, "utf8");
  if (!text.includes("@appApi")) continue;
  const source = ts.createSourceFile(
    service,
    text,
    ts.ScriptTarget.Latest,
    true,
  );
  let doc:
    | {
        summary: string;
        request: string;
        response: string;
        route?: string;
        method?: "post" | "put";
      }
    | undefined;
  function visit(node: ts.Node) {
    if (
      ts.isMethodDeclaration(node) &&
      node.name &&
      ts.isIdentifier(node.name) &&
      (node.name.text === "connect" || node.name.text === "configure")
    ) {
      for (const c of ts.getLeadingCommentRanges(text, node.getFullStart()) ??
        []) {
        const comment = text.slice(c.pos, c.end);
        if (!comment.includes("@appApi")) continue;
        const yaml = comment
          .replace(/^\/\*\*/, "")
          .replace(/\*\/$/, "")
          .split(/\r?\n/)
          .map((line) => line.replace(/^\s*\* ?/, ""))
          .join("\n")
          .replace(/^\s*@appApi\s*$/m, "");
        doc = parse(yaml);
      }
      if (doc) {
        const declaration = doc;
        let used = false;
        function find(n: ts.Node) {
          if (
            ts.isCallExpression(n) &&
            ts.isPropertyAccessExpression(n.expression) &&
            n.expression.name.text === "safeParse" &&
            n.expression.expression.getText(source) === declaration.request
          )
            used = true;
          ts.forEachChild(n, find);
        }
        find(node);
        if (
          (declaration.request === "none"
            ? node.parameters.length !== 1
            : !used) ||
          declaration.response !== "ConnectedAppStatusWithText" ||
          !node.type?.getText(source).includes(declaration.response)
        )
          throw new Error(
            `${app}: annotation must match the request validator and response type`,
          );
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!doc) continue;
  const {
    summary,
    request,
    response,
    route,
    method = "post",
  } = doc as {
    summary: string;
    request: string;
    response: string;
    route?: string;
    method?: "post" | "put";
  };
  if (!summary || !request || !response)
    throw new Error(`${app}: incomplete @appApi`);
  let schema: Record<string, unknown> | undefined;
  if (request !== "none") {
    const model = requireModule(resolve(appsRoot, app, "models"));
    const validator = model[request];
    if (!(validator instanceof z.ZodType))
      throw new Error(`${app}: ${request} is not an exported Zod schema`);
    const { $schema: _, ...generated } = z.toJSONSchema(validator, {
      io: "input",
      unrepresentable: ({ zodSchema }) =>
        zodSchema._zod.def.type === "date"
          ? { type: "string", format: "date-time" }
          : {},
    });
    schema = generated;
  }
  const name = app === "ics" ? "ics-feed" : app;
  const title = name
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
  const document = {
    openapi: "3.1.0",
    info: { title: `${title} API`, version: "1.0.0" },
    servers: [{ url: "https://app.hacado.com" }],
    security: [{ apiToken: [] }],
    paths: {
      [route ? `/api/apps/{id}/admin/${route}` : "/api/apps/{id}/admin"]: {
        [method]: {
          operationId: `configure_${app.replace(/-/g, "_")}`,
          summary,
          description:
            request === "none"
              ? "Connects the installed app. App access checks apply."
              : "Updates this installed app's configuration. App access checks apply. Sensitive changes may require an additional critical-action grant.",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              description: "Installed app ID.",
              schema: { type: "string" },
            },
          ],
          ...(schema
            ? {
                requestBody: {
                  required: true,
                  content: {
                    "application/json": {
                      schema: {
                        $ref: "#/components/schemas/ConfigurationInput",
                      },
                    },
                  },
                },
              }
            : route
              ? {}
              : {
                  requestBody: {
                    required: true,
                    description:
                      "The handler ignores the value, but the endpoint requires valid JSON. Send null.",
                    content: {
                      "application/json": {
                        schema: { type: "null" },
                        example: null,
                      },
                    },
                  },
                }),
          responses: {
            "200": {
              description:
                "Connection or configuration status. A failed status can be returned with HTTP 200.",
              content: {
                "application/json": {
                  schema: { $ref: `#/components/schemas/${response}` },
                },
              },
            },
            "400": { description: "Invalid configuration." },
            "403": {
              description:
                "App access denied or additional authorization required.",
            },
          },
        },
      },
    },
    components: {
      securitySchemes: {
        apiToken: { type: "apiKey", in: "header", name: "X-API-Key" },
      },
      schemas: {
        ...(schema
          ? { ConfigurationInput: relocate(schema, "ConfigurationInput") }
          : {}),
        [response]: relocate(status, response),
      },
    },
  };
  const output = resolve(publicDir, "openapi", name, "schema.json"),
    generated = `${JSON.stringify(document, null, 2)}\n`;
  if (check) {
    if (!existsSync(output) || readFileSync(output, "utf8") !== generated) {
      console.error(`${name} OpenAPI is out of date.`);
      process.exitCode = 1;
    }
  } else {
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, generated);
    console.log(`Generated ${output}`);
  }
}
