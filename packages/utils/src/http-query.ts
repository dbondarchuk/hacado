import { parseJSON } from "./fetch-with-json";

/** Reads ordinary query parameters and JSON-encoded arrays or objects. */
export function readHttpQuery(
  request: Request,
  jsonFields: readonly string[] = [],
  options: { booleanArrayFields?: readonly string[] } = {},
): Record<string, unknown> {
  const params = new URL(request.url).searchParams;
  const result: Record<string, unknown> = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    if (values.length > 1) {
      result[key] = values;
      continue;
    }

    const value = values[0];
    if (
      jsonFields.includes(key) &&
      (value.startsWith("[") || value.startsWith("{"))
    ) {
      try {
        result[key] = parseJSON(value);
        continue;
      } catch {
        // Leave invalid JSON for the route's schema to reject.
      }
    }

    result[key] = value;
  }

  for (const key of options.booleanArrayFields ?? []) {
    if (!(key in result)) continue;

    const values = Array.isArray(result[key]) ? result[key] : [result[key]];
    result[key] = values.map((value) =>
      value === "true" ? true : value === "false" ? false : value,
    );
  }

  return result;
}
