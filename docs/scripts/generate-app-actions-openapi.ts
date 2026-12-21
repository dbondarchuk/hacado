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
const modelSource = ts.createSourceFile(
  modelFile,
  readFileSync(modelFile, "utf8"),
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
};
const declarations: Declaration[] = [];
const dispatch = new Map<string, string>();
const validators = new Map<string, string>();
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
        [value.summary, value.action, value.request, value.response].some(
          (v) => typeof v !== "string" || !v,
        )
      )
        throw new Error(`Invalid @appApi on ${node.name.text}`);
      declarations.push({ ...value, method: node.name.text });
    }
  }
  let owner = node.parent;
  while (owner && !ts.isMethodDeclaration(owner)) owner = owner.parent;
  if (
    ts.isCaseClause(node) &&
    ts.isIdentifier(node.expression) &&
    owner &&
    ts.isMethodDeclaration(owner) &&
    owner.name &&
    ts.isIdentifier(owner.name) &&
    owner.name.text === "processRequest"
  ) {
    for (const statement of node.statements) {
      if (!ts.isReturnStatement(statement) || !statement.expression) continue;
      let expression = statement.expression;
      if (ts.isAwaitExpression(expression)) expression = expression.expression;
      if (
        ts.isCallExpression(expression) &&
        ts.isPropertyAccessExpression(expression.expression) &&
        expression.expression.expression.kind === ts.SyntaxKind.ThisKeyword
      )
        dispatch.set(node.expression.text, expression.expression.name.text);
    }
  }
  ts.forEachChild(node, visit);
}
function visitModels(node: ts.Node) {
  if (
    ts.isVariableDeclaration(node) &&
    ts.isIdentifier(node.name) &&
    node.name.text === "requestActionSchema" &&
    node.initializer &&
    ts.isCallExpression(node.initializer) &&
    ts.isArrayLiteralExpression(node.initializer.arguments[0])
  ) {
    for (const entry of node.initializer.arguments[0].elements) {
      if (!ts.isObjectLiteralExpression(entry)) continue;
      const fields = new Map(
        entry.properties
          .filter(ts.isPropertyAssignment)
          .map((p) => [p.name.getText(modelSource), p.initializer]),
      );
      const action = fields.get("type"),
        schema = fields.get("data");
      if (
        action &&
        schema &&
        ts.isIdentifier(action) &&
        ts.isIdentifier(schema)
      )
        validators.set(action.text, schema.text);
    }
  }
  ts.forEachChild(node, visitModels);
}
visit(source);
visitModels(modelSource);
if (!declarations.length) throw new Error(`No ${appTitle} API actions found`);
const schemas: Record<string, any> = {};
const actions = declarations.map((declaration) => {
  if (
    dispatch.get(declaration.action) !== declaration.method ||
    validators.get(declaration.action) !== declaration.request
  )
    throw new Error(
      `${declaration.method}: action must match the dispatcher and request validator`,
    );
  const type = models[declaration.action],
    validator = models[declaration.request];
  if (typeof type !== "string" || !(validator instanceof z.ZodObject))
    throw new Error(`${declaration.method}: invalid action or request schema`);
  const requestName = `${declaration.method.replace(/^process/, "").replace(/Request$/, "")}Input`,
    responseName = declaration.response;
  const { $schema: _, ...request } = z.toJSONSchema(
    validator.safeExtend({ type: z.literal(type) }),
    {
      io: "input",
      unrepresentable: ({ zodSchema }) =>
        zodSchema._zod.def.type === "date"
          ? { type: "string", format: "date-time" }
          : {},
    },
  );
  schemas[requestName] = request;
  if (!schemas[responseName]) {
    if (responseName === "boolean" || responseName === "null")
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
    summary: declaration.summary,
    request: requestName,
    response: responseName,
  };
});
if (new Set(actions.map((a) => a.name)).size !== actions.length)
  throw new Error(`Duplicate ${appTitle} API action`);
const document = {
  openapi: "3.1.0",
  info: {
    title: `${appTitle} API`,
    version: "1.0.0",
    description: `Actions for an installed ${appTitle} app.`,
  },
  servers: [{ url: "https://app.hacado.com" }],
  security: [{ apiToken: [] }],
  paths: {
    "/api/apps/{id}/process": {
      post: {
        operationId: `process${appTitle.replace(/\s/g, "")}Action`,
        summary: `Process a ${appTitle} action`,
        description: `The request type selects an action. See the ${appTitle} API reference for the response to each action.`,
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: `Installed ${appTitle} app ID.`,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                oneOf: actions.map((a) => ({
                  $ref: `#/components/schemas/${a.request}`,
                })),
                discriminator: { propertyName: "type" },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Action result.",
            content: {
              "application/json": {
                schema: {
                  anyOf: [...new Set(actions.map((a) => a.response))].map(
                    (name) => ({ $ref: `#/components/schemas/${name}` }),
                  ),
                },
              },
            },
          },
          "400": { description: "Invalid request." },
          "403": { description: "App access denied." },
          "404": {
            description:
              "The requested item was not found or cannot be deleted.",
          },
        },
      },
    },
  },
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
