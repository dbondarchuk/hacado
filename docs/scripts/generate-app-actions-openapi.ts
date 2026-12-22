import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import ts from "typescript";
import { parse } from "yaml";
import { z } from "zod";
import { typeScriptSchema } from "./admin-openapi/typescript-schema";

const root = resolve(__dirname, "../..");
const app =
  process.argv.find(
    (argument) =>
      argument === "blog" ||
      argument === "waitlist" ||
      argument === "gift-card-studio" ||
      argument === "busy-events" ||
      argument === "weekly-schedule",
  ) ?? "forms";
const appTitle =
  app === "blog"
    ? "Blog"
    : app === "waitlist"
      ? "Waitlist"
      : app === "gift-card-studio"
        ? "Gift Card Studio"
        : app === "busy-events"
          ? "Busy Events"
          : app === "weekly-schedule"
            ? "Weekly Schedule"
            : "Forms";
const appDir = resolve(root, `packages/app-store/src/apps/${app}`);
const nestedService = resolve(appDir, "service/service.ts");
const nestedModels = resolve(appDir, "models/app.ts");
const serviceFile = existsSync(nestedService)
  ? nestedService
  : resolve(appDir, "service.ts");
const modelFile = existsSync(nestedModels)
  ? nestedModels
  : resolve(appDir, "models.ts");
const output = resolve(__dirname, `../public/openapi/${app}/schema.json`);
const source = ts.createSourceFile(
  serviceFile,
  readFileSync(serviceFile, "utf8"),
  ts.ScriptTarget.Latest,
  true,
);
const models = createRequire(__filename)(modelFile) as Record<string, unknown>;
type Declaration = {
  summary: string;
  action: string;
  request: string;
  response: string;
  method: string;
  route?: string;
  httpMethod?: "get" | "post" | "put" | "patch" | "delete";
  bodyField?: string;
  operationId?: string;
};
const declarations: Declaration[] = [];
function visit(node: ts.Node) {
  if (ts.isMethodDeclaration(node) && node.name && ts.isIdentifier(node.name)) {
    for (const comment of ts.getLeadingCommentRanges(
      source.text,
      node.getFullStart(),
    ) ?? []) {
      const text = source.text.slice(comment.pos, comment.end);
      if (!text.includes("@appApi")) continue;
      const yaml = text
        .replace(/^\/\*\*/, "")
        .replace(/\*\/$/, "")
        .split(/\r?\n/)
        .map((line) => line.replace(/^\s*\* ?/, ""))
        .join("\n")
        .replace(/^\s*@appApi\s*$/m, "");
      const value = parse(yaml) as Omit<Declaration, "method">;
      if (
        !value ||
        [
          value.summary,
          value.action,
          value.request,
          value.response,
          value.route,
          value.httpMethod,
        ].some((v) => typeof v !== "string" || !v)
      )
        throw new Error(`Invalid @appApi on ${node.name.text}`);
      declarations.push({ ...value, method: node.name.text });
    }
  }
  ts.forEachChild(node, visit);
}
visit(source);
if (!declarations.length) throw new Error(`No ${appTitle} API actions found`);
const schemas: Record<string, any> = {};
let dispatcher = "";
function findDispatcher(node: ts.Node) {
  if (
    ts.isMethodDeclaration(node) &&
    node.name?.getText(source) === "processAdminCall"
  ) {
    dispatcher = node.getText(source);
  }
  ts.forEachChild(node, findDispatcher);
}
findDispatcher(source);
const actions = declarations.map((declaration) => {
  if (
    !declaration.route ||
    (!source.text.includes(
      `"${declaration.route.replace(/\{([^}]+)\}/g, ":$1")}"`,
    ) &&
      !dispatcher.includes(`${declaration.route}:`)) ||
    (declaration.request !== "defaultRequestSchema" &&
      !source.text.includes(declaration.request)) ||
    !source.text.includes(`this.${declaration.method}(`)
  ) {
    throw new Error(
      `${declaration.method}: route, validator, and handler must match the dispatcher`,
    );
  }
  const type = models[declaration.action],
    validator = models[declaration.request];
  if (typeof type !== "string" || !(validator instanceof z.ZodObject))
    throw new Error(`${declaration.method}: invalid action or request schema`);
  const requestName = `${declaration.method.replace(/^process/, "").replace(/Request$/, "")}Input`,
    responseName = declaration.response;
  const { $schema: _, ...request } = z.toJSONSchema(validator, {
    io: "input",
    unrepresentable: ({ zodSchema }) =>
      zodSchema._zod.def.type === "date"
        ? { type: "string", format: "date-time" }
        : {},
  });
  schemas[requestName] = request;
  if (!schemas[responseName]) {
    if (["boolean", "null", "number"].includes(responseName))
      schemas[responseName] = { type: responseName };
    else {
      const generated = typeScriptSchema(
        { module: `@hacado/app-store/${app}/models`, export: responseName },
        serviceFile,
      );
      const relocate = (value: any): any =>
        Array.isArray(value)
          ? value.map(relocate)
          : value && typeof value === "object"
            ? Object.fromEntries(
                Object.entries(value).map(([k, v]) => [
                  k,
                  k === "$ref" &&
                  typeof v === "string" &&
                  v.startsWith("#/$defs/")
                    ? `#/components/schemas/${responseName}/${v.slice(2)}`
                    : relocate(v),
                ]),
              )
            : value;
      schemas[responseName] = relocate(generated);
    }
  }
  return {
    name: type,
    operationId: declaration.operationId ?? type,
    summary: declaration.summary,
    request: requestName,
    response: responseName,
    ...(declaration.route
      ? {
          route: declaration.route,
          httpMethod: declaration.httpMethod ?? "post",
          ...(declaration.bodyField
            ? { bodyField: declaration.bodyField }
            : {}),
        }
      : {}),
  };
});
if (new Set(actions.map((a) => a.operationId)).size !== actions.length)
  throw new Error(`Duplicate ${appTitle} API operation ID`);

// Route tables are the runtime source of truth. Fail generation if an
// operation was added without a matching reference declaration.
function checkRouteCoverage(node: ts.Node) {
  if (
    ts.isVariableDeclaration(node) &&
    ts.isIdentifier(node.name) &&
    /AdminRoutes$/.test(node.name.text) &&
    node.initializer
  ) {
    const initializer = ts.isAsExpression(node.initializer)
      ? node.initializer.expression
      : node.initializer;
    if (ts.isArrayLiteralExpression(initializer)) {
      for (const element of initializer.elements) {
        if (!ts.isObjectLiteralExpression(element)) continue;
        const properties = new Map(
          element.properties.flatMap((property) =>
            ts.isPropertyAssignment(property) &&
            ts.isIdentifier(property.name) &&
            ts.isStringLiteral(property.initializer)
              ? [[property.name.text, property.initializer.text] as const]
              : [],
          ),
        );
        const method = properties.get("method")?.toLowerCase();
        const path = properties.get("path")?.replace(/:([^/]+)/g, "{$1}");
        if (
          method &&
          path &&
          !actions.some(
            (action) => action.httpMethod === method && action.route === path,
          )
        ) {
          throw new Error(
            `Undocumented app route: ${method.toUpperCase()} ${path}`,
          );
        }
      }
    }
  }
  ts.forEachChild(node, checkRouteCoverage);
}
checkRouteCoverage(source);
const document: any = {
  openapi: "3.1.0",
  info: {
    title: `${appTitle} API`,
    version: "1.0.0",
    description: `Actions for an installed ${appTitle} app.`,
  },
  servers: [{ url: "https://app.hacado.com" }],
  security: [{ apiToken: [] }],
  paths: Object.fromEntries(
    Object.entries(
      actions.reduce(
        (all, action) => {
          const route = action as typeof action & {
            route: string;
            httpMethod: string;
            bodyField?: string;
          };
          const path = `/api/apps/{id}/admin/${route.route}`;
          const operations = all[path] ?? (all[path] = {});
          const pathParams = Array.from(
            route.route.matchAll(/\{([^}]+)\}/g),
            (match) => match[1],
          );
          const pathFields = new Set(pathParams);
          if (pathParams.some((name) => name.endsWith("Id")))
            pathFields.add("id");
          const requestSchema = schemas[action.request];
          const querySchema = requestSchema.properties?.query ?? requestSchema;
          const queryProperties = querySchema.properties ?? {};
          const requiredQuery = new Set<string>(querySchema.required ?? []);
          const bodySchema = route.bodyField
            ? requestSchema.properties[route.bodyField]
            : pathParams.length
              ? {
                  ...requestSchema,
                  properties: Object.fromEntries(
                    Object.entries(requestSchema.properties ?? {}).filter(
                      ([name]) => !pathFields.has(name),
                    ),
                  ),
                  required: (requestSchema.required ?? []).filter(
                    (name: string) => !pathFields.has(name),
                  ),
                }
              : { $ref: `#/components/schemas/${action.request}` };
          const hasBody =
            route.bodyField ||
            Object.keys(requestSchema.properties ?? {}).some(
              (name) => !pathFields.has(name),
            );
          if (operations[route.httpMethod])
            throw new Error(`Duplicate app route: ${route.httpMethod} ${path}`);
          operations[route.httpMethod] = {
            operationId: action.operationId,
            summary: action.summary,
            parameters: [
              {
                name: "id",
                in: "path",
                required: true,
                description: `Installed ${appTitle} app ID.`,
                schema: { type: "string" },
              },
              ...pathParams.map((name) => ({
                name,
                in: "path",
                required: true,
                schema: { type: "string" },
              })),
              ...((route.httpMethod === "get" && pathParams.length === 0) ||
              route.httpMethod === "delete"
                ? Object.entries(queryProperties)
                    .filter(([name]) => !pathFields.has(name))
                    .map(([name, schema]: [string, any]) => ({
                      name,
                      in: "query",
                      required: requiredQuery.has(name),
                      ...(schema.type === "array" || schema.type === "object"
                        ? { content: { "application/json": { schema } } }
                        : { schema }),
                    }))
                : []),
              ...(route.route === "ai/generate"
                ? [
                    {
                      name: "Accept",
                      in: "header",
                      schema: { type: "string" },
                      description:
                        "Use text/event-stream to receive progress events.",
                    },
                  ]
                : []),
            ],
            ...(route.route === "connect" ||
            route.httpMethod === "get" ||
            route.httpMethod === "delete" ||
            !hasBody
              ? {}
              : {
                  requestBody: {
                    required: true,
                    content: {
                      "application/json": {
                        schema: bodySchema,
                      },
                    },
                  },
                }),
            responses: {
              "200": {
                description: "Operation result.",
                content: {
                  "application/json": {
                    schema: { $ref: `#/components/schemas/${action.response}` },
                  },
                  ...(route.route === "ai/generate"
                    ? { "text/event-stream": { schema: { type: "string" } } }
                    : {}),
                },
              },
              "400": { description: "Invalid request." },
              "403": { description: "App access denied." },
              "404": {
                description:
                  "The requested item was not found or cannot be deleted.",
              },
            },
          };
          return all;
        },
        {} as Record<string, Record<string, unknown>>,
      ),
    ),
  ),
  components: {
    securitySchemes: {
      apiToken: { type: "apiKey", in: "header", name: "X-API-Key" },
    },
    schemas,
  },
  "x-hacado-actions": actions,
};
const generated = `${JSON.stringify(document, null, 2)}\n`;
if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== generated) {
    console.error(
      `${appTitle} OpenAPI is out of date. Run yarn generate:admin-openapi in docs.`,
    );
    process.exitCode = 1;
  }
} else {
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, generated);
  console.log(`Generated ${output}`);
}
