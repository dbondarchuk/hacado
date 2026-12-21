# Hacado documentation

Product documentation for Hacado, built with [Next.js](https://nextjs.org/) and [Nextra](https://nextra.site/).

## Scripts

From this directory:

```bash
yarn dev
yarn build
yarn start
```

The dev server uses port `3003`.

## Content

- Guides live under `content/` and are served at `/docs/...`.
- Sidebar order is set in each folder’s `_meta.ts`.
- Images and the favicon live in `public/`.
- The homepage is `app/page.tsx`.

## Admin API reference

The API reference at `/docs/api-reference` reads `public/openapi/admin/schema.json`.
The generator discovers every admin `route.ts`. Document each HTTP method in an
`@openapi` JSDoc comment above its exported handler. Generation fails when a
handler has no contract, documented methods do not match exports, or an obsolete
`openapi.ts` sidecar is present.

The JSDoc format is a YAML OpenAPI operation. For example:

```ts
import { appointmentOptionSchema } from "@hacado/types/booking";

/**
 * @openapi
 * summary: Create a service
 * tags: [Catalog Services]
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         x-zod-schema: appointmentOptionSchema
 *         x-zod-component: CatalogServiceInput
 * responses:
 *   "201":
 *     description: Created service.
 */
export async function POST(request: Request) {
  // Handler implementation.
}
```

`x-zod-schema` is a generator convention: name a non-type named import from
`@hacado/types/*` or `@hacado/api-sdk/admin/schemas/*`. The generator loads that
validator, converts its input to JSON Schema, and replaces the marker with a
component reference. It does not import the route module. `x-zod-component` is
optional and overrides the component name, which otherwise defaults to the
local import name. Validator declarations inside the route, default and
namespace imports, and arbitrary modules are not supported.

For a shared validator that is not imported by the handler, `x-zod-schema` can
instead specify `module` and `export`, and optionally `key`, `partial: true`,
or `unrepresentable: any` / `date-or-any` for schemas requiring those conversion
options. The route's own `./request-schema` module is also supported. The
generator never imports `route.ts`.

For larger request and response models, reference an exported TypeScript type
instead of repeating its properties in the comment:

```yaml
schema:
  x-typescript-schema:
    module: "@hacado/types/booking"
    export: PaymentSummary
  x-typescript-component: PaymentResponse
```

The generator derives the JSON Schema from the type without importing the route.
Supported modules are `@hacado/types/*`, `@hacado/ai-builder-core`, and
`@hacado/ai-avo/contracts`; the export must be a named type or interface.
`x-typescript-component` is optional. Use the runtime Zod schema for validated
inputs when available. Schema generation does not prove that a handler returns
the type it documents, so keep handler annotations and contracts aligned.
Currently, `Record<string, T>` is supported for primitive values and open-ended
values; other value types cause generation to fail rather than silently produce
an incomplete map.

For intentionally open-ended Zod values, use `.meta()` to provide a `title`,
`description`, and representative `examples`, as in `pageContentSchema`.
This documents the value without changing validation. Request schemas and named
models are displayed in the reference alongside request examples.

Additional generator-only fields preserve shared values without copying them:

- `x-hacado-components` declares shared OpenAPI components for the route; its
  values can include `x-zod-schema` and `x-typescript-schema` markers.
- `x-hacado-import` takes `module` and `export` and inserts the exported value.
  It also supports `keys`, `exclude`, and a `format` with `prefix`, `separator`,
  and `suffix` for descriptions built from runtime enums.
- `x-hacado-schema-maps` and `x-hacado-map-refs` generate components and
  references from a shared map of Zod schemas.
- `x-hacado-path-parameters` declares parameters shared by all operations on
  a path; `x-hacado-tag-descriptions` supplies descriptions for reference sections.

These fields are resolved while generating the OpenAPI document and do not
appear in the published schema. Existing route comments show examples.

Document requests, responses, and access requirements against the handler.
The generator checks YAML syntax, basic operation fields, method coverage, and
schema imports; tests also reject incomplete operations and unresolved schema
references. These checks do not infer handler behavior or prove the contract is
complete. App dispatchers and catch-all paths require documentation of their
variable behavior.

### App API reference

Apps with a single configuration request use `@appApi` on `processRequest`,
pointing to the Zod validator it uses. The generator checks the validator and
response type against the handler and produces an OpenAPI file for each app.
For handlers that ignore the body, `request: none` documents a JSON `null`
body, which the shared endpoint requires in order to parse the request.
The reference covers that configuration request; additional app actions and
public callbacks must be documented separately.

Forms, Blog, Waitlist, Gift Card Studio, Busy Events, and Weekly Schedule actions are opted in using `@appApi` on their service handlers. Each
annotation names the action constant, the existing request Zod schema, and an
exported response type (or `boolean` / `null`). The action generator checks that the
action matches the handler in the dispatcher and the validator in its tagged
union. It generates an OpenAPI document per app; each reference displays
each action with its own request and response while retaining the real shared
`POST /api/apps/{id}/process` endpoint. The combined OpenAPI operation uses
`oneOf` for requests and `anyOf` for responses, whose shapes may overlap. Annotations document behavior;
they do not enforce response types or grant access.

When built in the monorepo, `yarn build` regenerates the admin and app schemas and concept
pages. Run `yarn generate:admin-openapi` in `docs` to regenerate them directly;
the JSON is generated locally and is not committed. `yarn check:admin-openapi`
checks that generated files are current, and `yarn test:admin-openapi` runs the
generator tests. Build the docs image from the repository root with
`docker build -f docs/Dockerfile .`; a temporary build stage generates the
schemas from the admin routes and shared packages. Operation tags determine
concept pages and sidebar entries; the introduction and token guide remain
hand-written.

`patches/nextra-theme-docs+4.6.1.patch` fixes a Nextra 4.6.1 bug where the docs layout drops its `children` prop before validating props, which otherwise crashes every guide page.
