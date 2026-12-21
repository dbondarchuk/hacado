import { createRequire } from "node:module";
import { resolve } from "node:path";
import * as TJS from "typescript-json-schema";

const load = createRequire(__filename);
const config = resolve(__dirname, "../../../packages/types/tsconfig.json");
const additionalModules = [
  "@hacado/ai-builder-core",
  "@hacado/ai-avo/contracts",
  "@hacado/app-store/forms/models",
  "@hacado/app-store/busy-events/models",
  "@hacado/app-store/weekly-schedule/models",
  "@hacado/app-store/gift-card-studio/models",
  "@hacado/app-store/blog/models",
  "@hacado/app-store/waitlist/models",
];
let state:
  | { program: TJS.Program; generator: TJS.JsonSchemaGenerator }
  | undefined;
const cache = new Map<string, Record<string, unknown>>();

/** Rewrite generator-local references to stable names within this component. */
function normalizeSchema(schema: TJS.Definition): Record<string, unknown> {
  const { $schema: _schema, definitions = {}, ...root } = schema;
  const names = new Map<string, string>();
  const pending: string[] = [];
  const normalizedDefinitions: Record<string, unknown> = {};

  // The TypeScript schema library currently drops the value type of mapped
  // Record<string, T> aliases. Restore primitives and reject unsupported values
  // instead of silently publishing an untyped map.
  function recordDefinition(name: string, definition: unknown): unknown {
    const match = name.match(/^Record<string,(.+)>\.[a-f0-9]{8}$/);
    if (!match) return definition;
    const types = match[1].split("|");
    if (types.every((type) => type === "any" || type === "unknown"))
      return definition;
    if (
      !types.every((type) =>
        ["string", "number", "boolean", "null"].includes(type),
      )
    )
      throw new Error(`Unsupported Record value type in ${name}`);
    return {
      ...(definition as Record<string, unknown>),
      additionalProperties: {
        type: types.length === 1 ? types[0] : types.sort(),
      },
    };
  }

  function visit(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(visit);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => {
        if (
          key === "$ref" &&
          typeof child === "string" &&
          child.startsWith("#/definitions/")
        ) {
          const original = decodeURIComponent(
            child.slice("#/definitions/".length),
          );
          if (!(original in definitions))
            throw new Error(`Missing generated type definition ${original}`);
          if (!names.has(original)) {
            names.set(original, `Type${names.size + 1}`);
            pending.push(original);
          }
          return [key, `#/$defs/${names.get(original)}`];
        }
        return [key, visit(child)];
      }),
    );
  }

  const result = visit(root) as Record<string, unknown>;
  for (let i = 0; i < pending.length; i++) {
    const name = pending[i];
    normalizedDefinitions[names.get(name)!] = visit(
      recordDefinition(name, definitions[name]),
    );
  }
  if (pending.length) result.$defs = normalizedDefinitions;
  return result;
}

/** Derive a component from an exported shared TypeScript type, without executing it. */
export function typeScriptSchema(
  spec: unknown,
  file: string,
): Record<string, unknown> {
  if (!spec || typeof spec !== "object" || Array.isArray(spec))
    throw new Error(`${file}: invalid x-typescript-schema`);
  const { module, export: exported } = spec as Record<string, unknown>;
  if (
    typeof module !== "string" ||
    !(
      module.startsWith("@hacado/types/") || additionalModules.includes(module)
    ) ||
    typeof exported !== "string"
  )
    throw new Error(
      `${file}: x-typescript-schema must name an exported supported shared type`,
    );
  const key = `${module}:${exported}`;
  const previous = cache.get(key);
  if (previous) return previous;
  let sourcePath: string;
  try {
    sourcePath = load.resolve(module);
  } catch (error) {
    throw new Error(`${file}: cannot resolve type module ${module}`, {
      cause: error,
    });
  }
  if (!state) {
    const base = TJS.programFromConfig(config);
    const program = TJS.ts.createProgram({
      rootNames: [
        ...base.getRootFileNames(),
        ...additionalModules.map((name) => load.resolve(name)),
      ],
      options: { ...base.getCompilerOptions(), jsx: TJS.ts.JsxEmit.ReactJSX },
    });
    const generator = TJS.buildGenerator(program, {
      required: true,
      uniqueNames: true,
      ignoreErrors: true,
    });
    if (!generator)
      throw new Error(
        `${file}: could not initialize TypeScript schema generator`,
      );
    state = { program, generator };
  }
  const { program, generator } = state;
  const source = program.getSourceFile(sourcePath);
  const checker = program.getTypeChecker();
  const moduleSymbol = source && checker.getSymbolAtLocation(source);
  const binding =
    moduleSymbol &&
    checker
      .getExportsOfModule(moduleSymbol)
      .find((symbol) => symbol.name === exported);
  const target =
    binding &&
    (binding.flags & TJS.ts.SymbolFlags.Alias
      ? checker.getAliasedSymbol(binding)
      : binding);
  const symbol =
    target &&
    generator
      .getSymbols(exported)
      .find((candidate) => candidate.symbol === target);
  if (
    !symbol ||
    !target?.declarations?.some(
      (declaration) =>
        TJS.ts.isTypeAliasDeclaration(declaration) ||
        TJS.ts.isInterfaceDeclaration(declaration),
    )
  )
    throw new Error(
      `${file}: ${exported} is not an exported TypeScript type in ${module}`,
    );
  let result: Record<string, unknown>;
  try {
    result = normalizeSchema(generator.getSchemaForSymbol(symbol.name));
  } catch (error) {
    throw new Error(
      `${file}: could not generate schema for ${module}:${exported}`,
      { cause: error },
    );
  }
  cache.set(key, result);
  return result;
}
