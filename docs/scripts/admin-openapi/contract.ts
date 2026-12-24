import { existsSync, readdirSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { parseRouteSource, readJsDocContract, routeHttpMethods } from "./jsdoc";

const appRoot = resolve(__dirname, "../../../apps/admin/src/app");
const methods = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);
type Operation = Record<string, unknown>;
type RouteContract = {
  openApi: Record<string, unknown>;
  schemas?: Record<string, unknown>;
  tagDescriptions?: Record<string, string>;
};
type Route = {
  file: string;
  url: string;
  optionalRoot?: string;
  catchAll?: string;
  methods: string[];
  contract: RouteContract;
};

function routeFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const file = resolve(directory, entry.name);
      if (entry.isDirectory()) return routeFiles(file);
      return entry.isFile() && entry.name === "route.ts" ? [file] : [];
    })
    .sort();
}

export function readHttpMethods(file: string): string[] {
  return routeHttpMethods(parseRouteSource(file));
}

function routeUrl(file: string, root = appRoot) {
  let catchAll: string | undefined;
  let optionalRoot: string | undefined;
  const segments = relative(root, dirname(file))
    .split(sep)
    .filter(Boolean)
    .flatMap((part) => {
      if ((part.startsWith("(") && part.endsWith(")")) || part.startsWith("@"))
        return [];
      const match = part.match(/^\[{1,2}(\.\.\.)?([^\]]+)\]{1,2}$/);
      if (!match) return [part];
      if (match[1]) catchAll = match[2];
      return [`{${match[2]}}`];
    });
  const url = `/${segments.join("/")}`;
  if (
    dirname(file)
      .split(sep)
      .some((part) => /^\[\[\.\.\./.test(part))
  ) {
    optionalRoot = `/${segments.slice(0, -1).join("/")}`;
  }
  return { url, optionalRoot, catchAll };
}

/** Route modules are inspected rather than imported: importing handlers can run server-only code. */
export function discoverAdminRoutes(root = appRoot): Route[] {
  return routeFiles(root).map((file) => {
    const sidecarPath = resolve(dirname(file), "openapi.ts");
    if (existsSync(sidecarPath))
      throw new Error(
        `OpenAPI documentation belongs in route.ts; remove ${sidecarPath}`,
      );
    const source = parseRouteSource(file);
    const contract = readJsDocContract(source);
    if (
      !Object.keys(contract.openApi).some((key) =>
        methods.has(key.toUpperCase()),
      )
    ) {
      throw new Error(`Missing @openapi documentation in ${file}`);
    }

    const exported = routeHttpMethods(source);
    if (!exported.length)
      throw new Error(`No HTTP method exports found: ${file}`);
    const documented = Object.keys(contract.openApi)
      .filter((key) => methods.has(key.toUpperCase()))
      .map((key) => key.toUpperCase())
      .sort();
    if (JSON.stringify(exported) !== JSON.stringify(documented)) {
      throw new Error(
        `OpenAPI methods do not match ${file}: route=${exported.join(",")} contract=${documented.join(",")}`,
      );
    }
    return { file, ...routeUrl(file, root), methods: exported, contract };
  });
}

const tokenSecurity = [
  { apiToken: [] },
  { sessionCookie: [] },
  { secureSessionCookie: [] },
];
const cookieSecurity = [{ sessionCookie: [] }, { secureSessionCookie: [] }];
function securityFor(url: string) {
  if (url.startsWith("/api/")) return tokenSecurity;
  if (url === "/health" || url === "/auth/email/verified") return [];
  // Non-API route authentication varies; the operation description identifies
  // these inventories as incomplete rather than claiming a precise policy.
  return [{}, ...cookieSecurity];
}

function pathParameters(url: string, catchAll?: string) {
  return [...url.matchAll(/\{([^}]+)\}/g)].map(([, name]) => ({
    name,
    in: "path",
    required: true,
    schema: { type: "string" },
    ...(name === catchAll
      ? {
          description:
            "Next.js catch-all parameter: represents one or more path segments.",
        }
      : {}),
  }));
}

function operationId(method: string, url: string) {
  return `${method.toLowerCase()}_${url.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "")}`;
}

/** Give inline request and response shapes a readable name in the reference UI. */
function nameBodySchemas(operation: Operation, id: string): Operation {
  const base = id
    .replace(
      /(^|[^A-Za-z0-9]+)([A-Za-z0-9])/g,
      (_, _separator, letter: string) => letter.toUpperCase(),
    )
    .replace(/[^A-Za-z0-9]/g, "");
  function nameContent(content: unknown, suffix: string) {
    if (!content || typeof content !== "object" || Array.isArray(content))
      return content;
    const entries = Object.entries(content);
    return Object.fromEntries(
      entries.map(([media, value]) => {
        if (!value || typeof value !== "object" || Array.isArray(value))
          return [media, value];
        const entry = value as Record<string, unknown>;
        const schema = entry.schema;
        if (!schema || typeof schema !== "object" || Array.isArray(schema))
          return [media, value];
        const shape = schema as Record<string, unknown>;
        if (
          "$ref" in shape ||
          "title" in shape ||
          !(
            shape.type === "object" ||
            shape.type === "array" ||
            "oneOf" in shape ||
            "anyOf" in shape ||
            "allOf" in shape
          )
        )
          return [media, value];
        const mediaSuffix =
          entries.length > 1
            ? media
                .replace(/[^A-Za-z0-9]+/g, " ")
                .replace(/(?:^|\s)(\w)/g, (_, letter: string) =>
                  letter.toUpperCase(),
                )
            : "";
        return [
          media,
          {
            ...entry,
            schema: { ...shape, title: `${base}${suffix}${mediaSuffix}` },
          },
        ];
      }),
    );
  }
  const request = operation.requestBody;
  const requestBody =
    request && typeof request === "object" && !Array.isArray(request)
      ? {
          ...request,
          content: nameContent(
            (request as Record<string, unknown>).content,
            "Request",
          ),
        }
      : request;
  const responses = Object.fromEntries(
    Object.entries(operation.responses as Record<string, unknown>).map(
      ([status, value]) => {
        if (!value || typeof value !== "object" || Array.isArray(value))
          return [status, value];
        const response = value as Record<string, unknown>;
        return [
          status,
          {
            ...response,
            ...(response.content
              ? { content: nameContent(response.content, `Response${status}`) }
              : {}),
          },
        ];
      },
    ),
  );
  return { ...operation, ...(request ? { requestBody } : {}), responses };
}

/** Zod emits root-relative $defs pointers; schemas are embedded under components. */
function relocateSchemaReferences(value: unknown, name: string): unknown {
  if (Array.isArray(value))
    return value.map((item) => relocateSchemaReferences(item, name));
  if (!value || typeof value !== "object") return value;
  const escapedName = name.replace(/~/g, "~0").replace(/\//g, "~1");
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      key === "$ref" &&
      typeof child === "string" &&
      child.startsWith("#/$defs/")
        ? `#/components/schemas/${escapedName}/${child.slice(2)}`
        : relocateSchemaReferences(child, name),
    ]),
  );
}

export function buildAdminOpenApi() {
  // Browser authentication and token management do not accept API key requests.
  const routes = discoverAdminRoutes().filter(
    ({ url }) =>
      url !== "/api/auth" &&
      !url.startsWith("/api/auth/") &&
      url !== "/auth" &&
      !url.startsWith("/auth/"),
  );
  const schemas: Record<string, unknown> = {};
  const tagDescriptions: Record<string, string> = {};
  for (const { contract, file } of routes) {
    for (const [name, rawSchema] of Object.entries(contract.schemas ?? {})) {
      const schema = relocateSchemaReferences(rawSchema, name);
      if (
        name in schemas &&
        JSON.stringify(schemas[name]) !== JSON.stringify(schema)
      )
        throw new Error(`Conflicting schema ${name} in ${file}`);
      schemas[name] = schema;
    }
    for (const [name, description] of Object.entries(
      contract.tagDescriptions ?? {},
    )) {
      if (name in tagDescriptions && tagDescriptions[name] !== description)
        throw new Error(`Conflicting tag description ${name} in ${file}`);
      tagDescriptions[name] = description;
    }
  }

  const paths: Record<string, Record<string, unknown>> = {};
  const tagNames = new Set<string>();
  const ids = new Set<string>();
  for (const route of routes) {
    for (const url of [
      route.url,
      ...(route.optionalRoot ? [route.optionalRoot] : []),
    ]) {
      if (paths[url]) throw new Error(`Multiple route files map to ${url}`);
      const declaredParameters = Array.isArray(
        route.contract.openApi.parameters,
      )
        ? (route.contract.openApi.parameters as Array<Record<string, unknown>>)
        : [];
      const params = pathParameters(url, route.catchAll).map(
        (parameter) =>
          declaredParameters.find(
            (item) => item.in === "path" && item.name === parameter.name,
          ) ?? parameter,
      );
      const item: Record<string, unknown> = {
        "x-hacado-route-file": relative(
          resolve(appRoot, "../../../.."),
          route.file,
        )
          .split(sep)
          .join("/"),
        ...(route.catchAll
          ? {
              "x-nextjs-catchall": route.catchAll,
              description:
                "This handler accepts multiple path segments; an OpenAPI path parameter cannot fully represent this catch-all route.",
            }
          : {}),
        ...(params.length ? { parameters: params } : {}),
      };
      for (const method of route.methods) {
        const key = method.toLowerCase();
        const operation = route.contract.openApi[key] as Operation;
        if (!operation || typeof operation !== "object" || !operation.responses)
          throw new Error(`Invalid ${method} contract in ${route.file}`);
        const currentId =
          route.optionalRoot && url === route.optionalRoot
            ? `${String(operation.operationId ?? operationId(method, route.url))}_root`
            : String(operation.operationId ?? operationId(method, url));
        if (ids.has(currentId))
          throw new Error(`Duplicate OpenAPI operationId ${currentId}`);
        ids.add(currentId);
        const tags =
          Array.isArray(operation.tags) && operation.tags.length
            ? (operation.tags as string[])
            : ["Other"];
        for (const tag of tags) tagNames.add(tag);
        item[key] = {
          ...nameBodySchemas(operation, currentId),
          ...(operation["x-hacado-contract-status"] === "incomplete"
            ? {
                summary: `[Incomplete] ${String(operation.summary ?? `${method} ${url}`)}`,
              }
            : {}),
          tags,
          operationId: currentId,
          security: operation.security ?? securityFor(url),
        };
      }
      paths[url] = item;
    }
  }

  return {
    openapi: "3.1.0",
    info: {
      title: "Hacado Admin API",
      version: "1.0.0",
      description:
        "Reference for admin route handlers. App dispatchers, catch-all routes, and service-defined results can have variable request and response formats.",
    },
    servers: [{ url: "https://app.hacado.com", description: "Hacado" }],
    security: [{ apiToken: [] }],
    tags: [...tagNames].map((name) => ({
      name,
      ...(tagDescriptions[name] ? { description: tagDescriptions[name] } : {}),
    })),
    components: {
      securitySchemes: {
        apiToken: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
          description:
            "Create a token in your profile. The full token is shown only once.",
        },
        sessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: "better-auth.session_token",
        },
        secureSessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: "__Secure-better-auth.session_token",
        },
      },
      schemas,
    },
    paths,
  };
}
