import * as z from "zod";

const schemaCache = new Map<string, unknown>();

type ZodLike = {
  def?: {
    type?: string;
    innerType?: ZodLike;
    shape?: Record<string, z.ZodTypeAny>;
  };
  unwrap?: () => ZodLike;
};

const STYLE_STUB = {
  type: "object",
  description:
    "Optional responsive style map. Keys must come from supportedStyles on this result. Do not invent raw CSS. Fetch property schemas via getStyleSchema({ properties, blockType }) and discover names via searchStyleProperties({ query, blockType }). Prefer getDesignTokens for brand colors/fonts.",
  additionalProperties: true,
} as const;

function unwrapZod(schema: ZodLike): ZodLike {
  let current: ZodLike = schema;

  for (let i = 0; i < 8; i++) {
    const type = current.def?.type;

    if (
      type === "optional" ||
      type === "nullable" ||
      type === "default" ||
      type === "prefault"
    ) {
      current = current.def?.innerType ?? current;
      continue;
    }

    if (
      (type === "optional" || type === "nullable") &&
      typeof current.unwrap === "function"
    ) {
      current = current.unwrap();
      continue;
    }

    break;
  }

  return current;
}

function getZodObjectShape(
  schema: z.ZodTypeAny | ZodLike | undefined,
): Record<string, z.ZodTypeAny> | null {
  if (!schema) return null;

  const unwrapped = unwrapZod(schema as ZodLike);

  if (unwrapped.def?.type !== "object" || !unwrapped.def.shape) {
    return null;
  }

  return unwrapped.def.shape;
}

export function extractSupportedStyleProperties(
  schema: z.ZodTypeAny,
): string[] | undefined {
  const rootShape = getZodObjectShape(schema);

  if (!rootShape?.style) return undefined;

  const styleShape = getZodObjectShape(rootShape.style);

  if (!styleShape) return undefined;

  return Object.keys(styleShape).sort();
}

export function zodSchemaToJson(
  schema: z.ZodTypeAny,
  cacheKey?: string,
): unknown {
  if (cacheKey) {
    const cached = schemaCache.get(cacheKey);
    if (cached) return cached;
  }

  let json: unknown;

  try {
    if (typeof (z as any).toJSONSchema === "function") {
      json = (z as any).toJSONSchema(schema);
    } else {
      json = {
        type: "object",
        description: "Schema serialization unavailable; validate server-side.",
        note: schema.description ?? schema.constructor?.name,
      };
    }
  } catch {
    json = {
      type: "object",
      description: "Failed to serialize schema; validate server-side.",
    };
  }

  if (cacheKey) {
    schemaCache.set(cacheKey, json);
  }

  return json;
}

/** Keep compatibility-only union branches out of the authoring schema. */
function authoringSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(authoringSchema);
  if (!value || typeof value !== "object") return value;

  const record = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(record)
      .filter(([key]) => key !== "aiLegacyOnly")
      .map(([key, child]) => [
        key,
        (key === "anyOf" || key === "oneOf") && Array.isArray(child)
          ? child
              .filter(
                (branch) =>
                  !branch ||
                  typeof branch !== "object" ||
                  !(branch as Record<string, unknown>).aiLegacyOnly,
              )
              .map(authoringSchema)
          : authoringSchema(child),
      ]),
  );
}

/** Move nested definitions to the document root, where JSON Schema refs resolve. */
function extractPropsDefinitions(props: unknown): {
  props: unknown;
  definitions?: Record<string, unknown>;
} {
  if (!props || typeof props !== "object" || Array.isArray(props)) {
    return { props };
  }

  const { $defs, ...rest } = props as Record<string, unknown>;
  if (!$defs || typeof $defs !== "object" || Array.isArray($defs)) {
    return { props };
  }

  const definitions = $defs as Record<string, unknown>;
  const used = new Set<string>();
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== "object") return;

    for (const [key, child] of Object.entries(value)) {
      if (
        key === "$ref" &&
        typeof child === "string" &&
        child.startsWith("#/$defs/")
      ) {
        const name = child.slice("#/$defs/".length);
        if (!used.has(name) && name in definitions) {
          used.add(name);
          visit(definitions[name]);
        }
      } else visit(child);
    }
  };

  visit(rest);
  return {
    props: rest,
    definitions: Object.fromEntries(
      [...used].map((name) => [name, definitions[name]]),
    ),
  };
}

/**
 * AI-facing block schema: full props, style stub + style key names.
 * Avoids inlining huge style JSON that truncates lock/prop fields.
 * Callers enrich style names with catalog descriptions into supportedStyles.
 */
export function blockSchemaForAi(
  schema: z.ZodTypeAny,
  cacheKey?: string,
): {
  schema: unknown;
  supportedStyleProperties?: string[];
} {
  const resolvedCacheKey = cacheKey ? `${cacheKey}:ai` : undefined;

  if (resolvedCacheKey) {
    const cached = schemaCache.get(resolvedCacheKey) as
      | {
          schema: unknown;
          supportedStyleProperties?: string[];
        }
      | undefined;

    if (cached) return cached;
  }

  const rootShape = getZodObjectShape(schema);
  const supportedStyleProperties = extractSupportedStyleProperties(schema);

  let result: {
    schema: unknown;
    supportedStyleProperties?: string[];
  };

  if (!rootShape) {
    result = { schema: authoringSchema(zodSchemaToJson(schema)) };
  } else {
    const properties: Record<string, unknown> = {};
    let definitions: Record<string, unknown> | undefined;

    if (rootShape.props) {
      const extracted = extractPropsDefinitions(
        authoringSchema(
          zodSchemaToJson(
            rootShape.props,
            cacheKey ? `${cacheKey}:props` : undefined,
          ),
        ),
      );

      properties.props = extracted.props;
      definitions = extracted.definitions;
    }

    if (rootShape.style) {
      properties.style = STYLE_STUB;
    }

    for (const [key, value] of Object.entries(rootShape)) {
      if (key === "props" || key === "style") continue;

      properties[key] = authoringSchema(
        zodSchemaToJson(
          value,
          cacheKey ? `${cacheKey}:field:${key}` : undefined,
        ),
      );
    }

    result = {
      schema: {
        type: "object",
        properties,
        ...(definitions && Object.keys(definitions).length
          ? { $defs: definitions }
          : {}),
        description: supportedStyleProperties?.length
          ? "Block data schema. Style value definitions are omitted - use supportedStyles + getStyleSchema. Prop field descriptions come from the schema."
          : undefined,
      },
      supportedStyleProperties,
    };
  }

  if (resolvedCacheKey) {
    schemaCache.set(resolvedCacheKey, result);
  }

  return result;
}

export function clearSchemaJsonCache() {
  schemaCache.clear();
}
