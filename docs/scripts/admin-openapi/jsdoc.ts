import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { parseDocument } from "yaml";
import { z } from "zod";
import { typeScriptSchema } from "./typescript-schema";

const load = createRequire(__filename);
const methods = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);

type Contract = {
  openApi: Record<string, unknown>;
  schemas: Record<string, unknown>;
  tagDescriptions: Record<string, string>;
};
type NamedImport = { module: string; exported: string };

function handlerDeclarations(source: ts.SourceFile) {
  const handlers: Array<{ method: string; node: ts.Node }> = [];
  for (const node of source.statements) {
    const exported =
      ts.canHaveModifiers(node) &&
      ts
        .getModifiers(node)
        ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
    if (
      exported &&
      ts.isFunctionDeclaration(node) &&
      node.name &&
      methods.has(node.name.text)
    ) {
      handlers.push({ method: node.name.text, node });
    }
    if (exported && ts.isVariableStatement(node)) {
      for (const declaration of node.declarationList.declarations) {
        if (
          ts.isIdentifier(declaration.name) &&
          methods.has(declaration.name.text)
        )
          handlers.push({ method: declaration.name.text, node });
      }
    }
    if (
      ts.isExportDeclaration(node) &&
      node.exportClause &&
      ts.isNamedExports(node.exportClause) &&
      !node.isTypeOnly
    ) {
      for (const element of node.exportClause.elements)
        if (!element.isTypeOnly && methods.has(element.name.text))
          handlers.push({ method: element.name.text, node });
    }
  }
  return handlers;
}

export function parseRouteSource(file: string) {
  return ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
}

export function routeHttpMethods(source: ts.SourceFile): string[] {
  return [
    ...new Set(handlerDeclarations(source).map(({ method }) => method)),
  ].sort();
}

function namedImports(source: ts.SourceFile): Map<string, NamedImport> {
  const imports = new Map<string, NamedImport>();
  for (const node of source.statements) {
    if (
      !ts.isImportDeclaration(node) ||
      !ts.isStringLiteral(node.moduleSpecifier) ||
      node.importClause?.isTypeOnly
    )
      continue;
    const bindings = node.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const item of bindings.elements) {
      if (!item.isTypeOnly)
        imports.set(item.name.text, {
          module: node.moduleSpecifier.text,
          exported: item.propertyName?.text ?? item.name.text,
        });
    }
  }
  return imports;
}

type ImportSpec = {
  module: string;
  export: string;
  key?: string;
  partial?: boolean;
  unrepresentable?: "any" | "date-or-any";
};

function loadShared(spec: ImportSpec, file: string): unknown {
  if (
    !spec ||
    typeof spec.module !== "string" ||
    typeof spec.export !== "string"
  )
    throw new Error(`${file}: invalid shared import`);
  const isLocalSchema = spec.module === "./request-schema";
  if (
    !(
      spec.module.startsWith("@hacado/types/") ||
      spec.module.startsWith("@hacado/api-sdk/admin/schemas/") ||
      isLocalSchema
    )
  ) {
    throw new Error(
      `${file}: x-zod-schema must come from a supported shared schema package`,
    );
  }
  try {
    const importer = isLocalSchema ? createRequire(file) : load;
    const imported = (importer(spec.module) as Record<string, unknown>)[
      spec.export
    ];
    if (spec.key !== undefined) {
      if (!imported || typeof imported !== "object" || !(spec.key in imported))
        throw new Error(`Missing key ${spec.key}`);
      return (imported as Record<string, unknown>)[spec.key];
    }
    if (imported === undefined)
      throw new Error(`Missing export ${spec.export}`);
    return imported;
  } catch (error) {
    throw new Error(
      `${file}: could not load ${spec.export} from ${spec.module}`,
      { cause: error },
    );
  }
}

function importValidator(
  name: unknown,
  imports: Map<string, NamedImport>,
  file: string,
) {
  let spec: ImportSpec;
  if (typeof name === "string") {
    const binding = imports.get(name);
    if (!binding)
      throw new Error(
        `${file}: x-zod-schema ${name} must name a non-type named import`,
      );
    spec = { module: binding.module, export: binding.exported };
  } else if (name && typeof name === "object" && !Array.isArray(name)) {
    spec = name as ImportSpec;
  } else throw new Error(`${file}: invalid x-zod-schema`);
  let value = loadShared(spec, file);
  if (!(value instanceof z.ZodType))
    throw new Error(`${file}: x-zod-schema is not an exported Zod schema`);
  if (spec.partial) {
    if (!(value instanceof z.ZodObject))
      throw new Error(`${file}: partial requires a Zod object`);
    value = value.partial();
  }
  try {
    const { $schema: _schema, ...schema } = z.toJSONSchema(value as z.ZodType, {
      io: "input",
      unrepresentable: ({ zodSchema }) =>
        spec.unrepresentable === "any"
          ? {}
          : zodSchema._zod.def.type === "date"
            ? { type: "string", format: "date-time" }
            : spec.unrepresentable === "date-or-any"
              ? {}
              : "throw",
    });
    return schema;
  } catch (error) {
    throw new Error(`${file}: could not convert Zod schema to JSON Schema`, {
      cause: error,
    });
  }
}

function resolveSchemas(
  value: unknown,
  imports: Map<string, NamedImport>,
  schemas: Record<string, unknown>,
  file: string,
): unknown {
  if (Array.isArray(value))
    return value.map((item) => resolveSchemas(item, imports, schemas, file));
  if (!value || typeof value !== "object") return value;
  const item = value as Record<string, unknown>;
  if ("x-hacado-import" in item) {
    const spec = item["x-hacado-import"] as ImportSpec & {
      keys?: boolean;
      exclude?: string[];
      format?: { prefix?: string; separator?: string; suffix?: string };
    };
    const loaded = loadShared(spec, file);
    let values: unknown = spec.keys ? Object.keys(loaded as object) : loaded;
    if (spec.exclude) {
      if (!Array.isArray(values))
        throw new Error(`${file}: exclude requires an array`);
      values = values.filter((entry) => !spec.exclude!.includes(String(entry)));
    }
    if (spec.format) {
      if (!Array.isArray(values))
        throw new Error(`${file}: format requires an array`);
      return `${spec.format.prefix ?? ""}${values.join(spec.format.separator ?? ", ")}${spec.format.suffix ?? ""}`;
    }
    return values;
  }
  if ("x-hacado-map-refs" in item) {
    const spec = item["x-hacado-map-refs"] as ImportSpec & { prefix: string };
    const map = loadShared(spec, file);
    if (
      !map ||
      typeof map !== "object" ||
      Array.isArray(map) ||
      typeof spec.prefix !== "string"
    )
      throw new Error(`${file}: invalid component map`);
    return Object.keys(map).map((key) => ({
      $ref: `#/components/schemas/${spec.prefix}${key}`,
    }));
  }
  if ("x-typescript-schema" in item) {
    if ("$ref" in item)
      throw new Error(
        `${file}: x-typescript-schema cannot be combined with $ref`,
      );
    const spec = item["x-typescript-schema"] as
      | { export?: unknown }
      | undefined;
    const component = item["x-typescript-component"] ?? spec?.export;
    if (typeof component !== "string" || !/^[A-Za-z0-9._-]+$/.test(component))
      throw new Error(`${file}: x-typescript-component must be a valid name`);
    const schema = typeScriptSchema(spec, file);
    if (
      component in schemas &&
      JSON.stringify(schemas[component]) !== JSON.stringify(schema)
    )
      throw new Error(
        `${file}: conflicting TypeScript schema component ${component}`,
      );
    schemas[component] = schema;
    const rest = Object.fromEntries(
      Object.entries(item)
        .filter(
          ([key]) =>
            key !== "x-typescript-schema" && key !== "x-typescript-component",
        )
        .map(([key, child]) => [
          key,
          resolveSchemas(child, imports, schemas, file),
        ]),
    );
    return { $ref: `#/components/schemas/${component}`, ...rest };
  }
  if ("x-typescript-component" in item)
    throw new Error(
      `${file}: x-typescript-component requires x-typescript-schema`,
    );
  if ("x-zod-schema" in item) {
    if ("$ref" in item)
      throw new Error(`${file}: x-zod-schema cannot be combined with $ref`);
    const name = item["x-zod-schema"];
    const component =
      item["x-zod-component"] ??
      (typeof name === "string" ? name : (name as ImportSpec)?.export);
    if (
      (typeof name !== "string" &&
        (!name || typeof name !== "object" || Array.isArray(name))) ||
      typeof component !== "string" ||
      !/^[A-Za-z0-9._-]+$/.test(component)
    ) {
      throw new Error(
        `${file}: x-zod-schema and x-zod-component must be valid names`,
      );
    }
    const schema = importValidator(name, imports, file);
    if (
      component in schemas &&
      JSON.stringify(schemas[component]) !== JSON.stringify(schema)
    )
      throw new Error(`${file}: conflicting Zod schema component ${component}`);
    schemas[component] = schema;
    const rest = Object.fromEntries(
      Object.entries(item)
        .filter(([key]) => key !== "x-zod-schema" && key !== "x-zod-component")
        .map(([key, child]) => [
          key,
          resolveSchemas(child, imports, schemas, file),
        ]),
    );
    return { $ref: `#/components/schemas/${component}`, ...rest };
  }
  if ("x-zod-component" in item)
    throw new Error(`${file}: x-zod-component requires x-zod-schema`);
  return Object.fromEntries(
    Object.entries(item).map(([key, child]) => [
      key,
      resolveSchemas(child, imports, schemas, file),
    ]),
  );
}

function validateOperation(
  operation: Record<string, unknown>,
  file: string,
  method: string,
) {
  const prefix = `${file}: invalid @openapi for ${method}`;
  for (const name of ["summary", "description", "operationId"]) {
    if (name in operation && typeof operation[name] !== "string")
      throw new Error(`${prefix}: ${name} must be a string`);
  }
  if (
    "tags" in operation &&
    (!Array.isArray(operation.tags) ||
      operation.tags.some((tag) => typeof tag !== "string" || !tag))
  ) {
    throw new Error(`${prefix}: tags must be an array of nonempty strings`);
  }
  if ("parameters" in operation && !Array.isArray(operation.parameters))
    throw new Error(`${prefix}: parameters must be an array`);
  if (
    "requestBody" in operation &&
    (!operation.requestBody ||
      typeof operation.requestBody !== "object" ||
      Array.isArray(operation.requestBody))
  )
    throw new Error(`${prefix}: requestBody must be an object`);
  const responses = operation.responses;
  if (
    !responses ||
    typeof responses !== "object" ||
    Array.isArray(responses) ||
    !Object.keys(responses).length
  )
    throw new Error(`${prefix}: responses must be a nonempty object`);
  for (const [status, response] of Object.entries(responses)) {
    if (
      !/^(default|[1-5]\d\d|[1-5]XX)$/.test(status) ||
      !response ||
      typeof response !== "object" ||
      Array.isArray(response)
    )
      throw new Error(`${prefix}: invalid response ${status}`);
    const entry = response as Record<string, unknown>;
    if (!("$ref" in entry) && typeof entry.description !== "string") {
      throw new Error(
        `${prefix}: response ${status} needs a description or $ref`,
      );
    }
  }
}

/** Parse documentation from handler comments without importing the route module. */
export function readJsDocContract(source: ts.SourceFile): Contract {
  const file = source.fileName;
  const openApi: Record<string, unknown> = {};
  const schemas: Record<string, unknown> = {};
  const tagDescriptions: Record<string, string> = {};
  const imports = namedImports(source);
  const declarations = handlerDeclarations(source);
  for (const { method, node } of declarations) {
    const tags = ts
      .getJSDocTags(node)
      .filter((tag) => tag.tagName.text === "openapi");
    if (!tags.length) continue;
    if (
      tags.length > 1 ||
      declarations.filter((item) => item.node === node).length > 1
    )
      throw new Error(
        `${file}: ${method} has ambiguous @openapi documentation`,
      );
    const comment = tags[0].comment;
    if (comment && typeof comment !== "string") {
      throw new Error(
        `${file}: @openapi YAML for ${method} cannot contain inline JSDoc tags`,
      );
    }
    const yaml = comment ?? "";
    const document = parseDocument(yaml, { uniqueKeys: true });
    if (document.errors.length)
      throw new Error(
        `${file}: invalid @openapi YAML for ${method}: ${document.errors[0].message}`,
      );
    let operation: unknown;
    try {
      operation = document.toJS({ maxAliasCount: 0 });
    } catch (error) {
      throw new Error(`${file}: invalid @openapi YAML for ${method}`, {
        cause: error,
      });
    }
    if (!operation || typeof operation !== "object" || Array.isArray(operation))
      throw new Error(`${file}: @openapi for ${method} must be a YAML object`);
    const key = method.toLowerCase();
    if (key in openApi)
      throw new Error(
        `${file}: duplicate @openapi documentation for ${method}`,
      );
    const metadata = operation as Record<string, unknown>;
    const components = metadata["x-hacado-components"];
    if (components) {
      if (typeof components !== "object" || Array.isArray(components))
        throw new Error(`${file}: invalid component definitions`);
      for (const [name, definition] of Object.entries(components)) {
        const item = definition as Record<string, unknown>;
        const schema =
          item && typeof item === "object" && "x-zod-schema" in item
            ? importValidator(item["x-zod-schema"], imports, file)
            : item && typeof item === "object" && "x-typescript-schema" in item
              ? typeScriptSchema(item["x-typescript-schema"], file)
              : resolveSchemas(definition, imports, schemas, file);
        if (
          name in schemas &&
          JSON.stringify(schemas[name]) !== JSON.stringify(schema)
        )
          throw new Error(`${file}: conflicting schema ${name}`);
        schemas[name] = schema;
      }
    }
    const schemaMaps = metadata["x-hacado-schema-maps"];
    if (schemaMaps) {
      if (!Array.isArray(schemaMaps))
        throw new Error(`${file}: invalid schema maps`);
      for (const spec of schemaMaps as Array<ImportSpec & { prefix: string }>) {
        const map = loadShared(spec, file);
        if (
          !map ||
          typeof map !== "object" ||
          Array.isArray(map) ||
          typeof spec.prefix !== "string"
        )
          throw new Error(`${file}: invalid schema map`);
        for (const mapKey of Object.keys(map)) {
          const name = `${spec.prefix}${mapKey}`;
          const schema = importValidator(
            { ...spec, key: mapKey },
            imports,
            file,
          );
          if (
            name in schemas &&
            JSON.stringify(schemas[name]) !== JSON.stringify(schema)
          )
            throw new Error(`${file}: conflicting schema ${name}`);
          schemas[name] = schema;
        }
      }
    }
    const descriptions = metadata["x-hacado-tag-descriptions"];
    if (descriptions) {
      if (typeof descriptions !== "object" || Array.isArray(descriptions))
        throw new Error(`${file}: invalid tag descriptions`);
      for (const [name, description] of Object.entries(descriptions)) {
        if (
          typeof description !== "string" ||
          (name in tagDescriptions && tagDescriptions[name] !== description)
        )
          throw new Error(`${file}: invalid tag description ${name}`);
        tagDescriptions[name] = description;
      }
    }
    const pathParams = metadata["x-hacado-path-parameters"];
    if (pathParams) {
      const resolved = resolveSchemas(pathParams, imports, schemas, file);
      if (!Array.isArray(resolved))
        throw new Error(`${file}: invalid path parameters`);
      if (
        "parameters" in openApi &&
        JSON.stringify(openApi.parameters) !== JSON.stringify(resolved)
      )
        throw new Error(`${file}: conflicting path parameters`);
      openApi.parameters = resolved;
    }
    const ordinary = Object.fromEntries(
      Object.entries(metadata).filter(
        ([name]) =>
          ![
            "x-hacado-components",
            "x-hacado-schema-maps",
            "x-hacado-tag-descriptions",
            "x-hacado-path-parameters",
          ].includes(name),
      ),
    );
    validateOperation(ordinary, file, method);
    openApi[key] = resolveSchemas(ordinary, imports, schemas, file);
  }
  return { openApi, schemas, tagDescriptions };
}
