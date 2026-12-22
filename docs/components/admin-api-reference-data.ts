import document from "../public/openapi/admin/schema.json";
import { sortApiPaths } from "./sort-api-paths";

export type ApiSection = string;

const methods = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
  "trace",
]);

/** Keep path parameters and shared schemas while showing one section's operations. */
export function buildApiSectionDocument(section: ApiSection) {
  const paths = Object.fromEntries(
    Object.entries(document.paths).flatMap(([path, pathItem]) => {
      const entries = Object.entries(pathItem).filter(([method, operation]) => {
        if (!methods.has(method)) return true;
        const tags = (operation as { tags?: string[] }).tags;
        return tags?.length ? tags.includes(section) : section === "Other";
      });

      return entries.some(([method]) => methods.has(method))
        ? [
            [
              path,
              Object.fromEntries(
                entries.map(([method, operation]) => {
                  if (!methods.has(method)) return [method, operation];
                  const value = operation as { tags?: string[] };
                  return [
                    method,
                    value.tags?.length
                      ? operation
                      : { ...value, tags: [section] },
                  ];
                }),
              ),
            ],
          ]
        : [];
    }),
  );

  // Keep only models reachable from this section, including nested component
  // references, so showing model names doesn't append the entire API to every page.
  const schemas = document.components.schemas as Record<string, unknown>;
  const needed = new Set<string>();
  const pending: string[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return void value.forEach(visit);
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      if (
        key === "$ref" &&
        typeof child === "string" &&
        child.startsWith("#/components/schemas/")
      ) {
        const name = child
          .slice("#/components/schemas/".length)
          .split("/")[0]
          .replace(/~1/g, "/")
          .replace(/~0/g, "~");
        if (name in schemas && !needed.has(name)) {
          needed.add(name);
          pending.push(name);
        }
      }
      visit(child);
    }
  };
  visit(paths);
  for (let i = 0; i < pending.length; i++) visit(schemas[pending[i]]);

  return {
    ...document,
    info: {
      ...document.info,
      title: `${section} API`,
      description: document.tags.find((tag) => tag.name === section)
        ?.description,
    },
    tags: document.tags.filter((tag) => tag.name === section).length
      ? document.tags.filter((tag) => tag.name === section)
      : [{ name: section }],
    components: {
      ...document.components,
      schemas: Object.fromEntries(
        Object.entries(schemas).filter(([name]) => needed.has(name)),
      ),
    },
    paths: sortApiPaths(paths),
  };
}
