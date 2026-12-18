import { outreachRequestSchema, outreachResultSchema } from "@/lib/outreach";
import { consoleBasePath } from "@/lib/paths";
import { reservedProspectSlugs } from "@/lib/prospect-slug";
import {
  prospectDemoSettingsSchema,
  prospectDemoSlugSchema,
  prospectInputSchema,
  prospectPatchSchema,
  prospectServiceInputSchema,
  prospectServiceRecordSchema,
  prospectServiceSchema,
  prospectSiteSchema,
  prospectStatusSchema,
} from "@/lib/types";
import { businessIndustryDefinitions } from "@hacado/types/utils";
import { z } from "zod";

export const dynamic = "force-dynamic";
const json = (schema: object) => ({ "application/json": { schema } });
const response = (description: string, schema?: object) => ({
  description,
  ...(schema ? { content: json(schema) } : {}),
});

const id = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string" },
};

const assetId = {
  name: "assetId",
  in: "path",
  required: true,
  schema: { type: "string", format: "uuid" },
};

const errors = {
  "400": response("Invalid input"),
  "401": response("Unauthorized"),
  "404": response("Not found"),
  "500": response("Request failed"),
};

const suggestedIndustries = businessIndustryDefinitions.map(
  (industry) => industry.id,
);

const settings = z.toJSONSchema(prospectDemoSettingsSchema);
const siteProspect = z.toJSONSchema(prospectSiteSchema, { io: "input" });
const slug = {
  ...z.toJSONSchema(prospectDemoSlugSchema),
  not: { enum: reservedProspectSlugs },
  description:
    "A single hostname label. Once the prospect is published and active, its demo is available at the document's x-published-demo-url-template; append book for the booking page. In local development, use x-local-demo-url-template. Inactive demos return 404.",
  examples: ["willow-studio"],
};

const generatedProspect = z.toJSONSchema(prospectInputSchema, { io: "input" });
const prospectInput = {
  ...generatedProspect,
  properties: {
    ...generatedProspect.properties,
    status: {
      ...z.toJSONSchema(prospectStatusSchema),
      default: "discovered",
      description: "Private outreach progress. Defaults to discovered.",
    },
    industry: {
      ...z.toJSONSchema(prospectInputSchema.shape.industry),
      description: "Industry from the shared business industry catalog.",
      "x-suggested-values": suggestedIndustries,
    },
  },
};

const prospectRecord = {
  ...prospectInput,
  required: ["_id", "businessName", "status", "createdAt", "updatedAt"],
  properties: {
    ...prospectInput.properties,
    _id: { type: "string", format: "uuid" },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
    demoCount: {
      type: "integer",
      description: "Included when listing prospects.",
    },
  },
};

const asset = {
  type: "object",
  required: [
    "_id",
    "prospectId",
    "kind",
    "name",
    "contentType",
    "size",
    "url",
    "createdAt",
  ],
  properties: {
    _id: { type: "string", format: "uuid" },
    prospectId: { type: "string" },
    kind: { type: "string", enum: ["logo", "additional"] },
    name: { type: "string" },
    contentType: { type: "string" },
    size: { type: "integer" },
    url: {
      type: "string",
      format: "uri",
      description:
        "Public image URL or authenticated download URL for other files.",
    },
    createdAt: { type: "string", format: "date-time" },
  },
};

const site = {
  type: "object",
  properties: { home: {}, booking: {}, prospect: siteProspect, settings },
  required: ["home", "booking", "prospect", "settings"],
};

const job = {
  type: "object",
  required: ["_id", "demoId", "status", "createdAt", "updatedAt"],
  properties: {
    _id: { type: "string" },
    demoId: { type: "string" },
    status: {
      type: "string",
      enum: ["queued", "running", "completed", "failed", "cancelled"],
    },
    instruction: { type: "string" },
    error: { type: "string" },
    qualityNotes: {
      type: "array",
      items: { type: "string" },
      description: "Non-blocking suggestions from the home page review.",
    },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
};

const demo = {
  type: "object",
  required: [
    "_id",
    "prospectId",
    "slug",
    "settings",
    "active",
    "revision",
    "createdAt",
    "updatedAt",
  ],
  properties: {
    _id: { type: "string" },
    prospectId: {
      type: "string",
      description: "Associated prospect record ID.",
    },
    slug,
    settings,
    draft: site,
    published: site,
    active: { type: "boolean" },
    revision: { type: "integer" },
    pendingImageChanges: {
      type: "boolean",
      description:
        "Images changed since the latest successful demo generation.",
    },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
    latestJob: { anyOf: [job, { type: "null" }] },
  },
};

const updated = {
  type: "object",
  required: ["updated"],
  properties: { updated: { type: "boolean" } },
};

export async function GET(request: Request) {
  const base = consoleBasePath(request.headers.get("host"));
  const domain =
    process.env.DEMO_BASE_DOMAIN?.trim().toLowerCase().replace(/\.$/, "") ||
    "{DEMO_BASE_DOMAIN}";

  let protocol = "https:";
  let port = "";
  try {
    const origin = new URL(
      process.env.DEMO_ORIGIN || process.env.CONSOLE_ORIGIN || "",
    );

    if (origin.protocol === "https:" || origin.protocol === "http:") {
      protocol = origin.protocol;
      port = origin.port ? `:${origin.port}` : "";
    }
  } catch {
    /* Use the standard HTTPS template when no console origin is configured. */
  }

  return Response.json({
    openapi: "3.1.0",
    info: {
      title: "Hacado Console API",
      version: "1.0.0",
      description:
        "Internal prospect management API. Use a console session or bearer token. Images have unguessable public URLs for use in demo sites; other file downloads require authentication.",
    },
    servers: [{ url: `${base}/api` }],
    "x-published-demo-url-template": `${protocol}//{slug}.${domain}${port}/`,
    "x-local-demo-url-template": "http://localhost:3010/{slug}",
    security: [
      { bearerAuth: [] },
      { sessionCookie: [] },
      { secureSessionCookie: [] },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer" },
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
      schemas: {
        ProspectSite: siteProspect,
        ProspectService: z.toJSONSchema(prospectServiceRecordSchema),
        DemoSettings: settings,
        Asset: asset,
        ProspectRecord: prospectRecord,
        Demo: demo,
        GenerationJob: job,
      },
    },
    paths: {
      "/prospects": {
        get: {
          summary: "List prospect records",
          responses: {
            "200": response("Prospects", {
              type: "array",
              items: { $ref: "#/components/schemas/ProspectRecord" },
            }),
            ...errors,
          },
        },
        post: {
          summary: "Create a prospect without a demo",
          requestBody: { required: true, content: json(prospectInput) },
          responses: {
            "201": response("Created prospect", {
              $ref: "#/components/schemas/ProspectRecord",
            }),
            ...errors,
          },
        },
      },
      "/prospects/{id}": {
        parameters: [id],
        get: {
          summary: "Get prospect details",
          responses: {
            "200": response("Prospect", {
              $ref: "#/components/schemas/ProspectRecord",
            }),
            ...errors,
          },
        },
        put: {
          summary: "Replace prospect details",
          requestBody: { required: true, content: json(prospectInput) },
          responses: { "200": response("Updated", updated), ...errors },
        },
        patch: {
          summary: "Update selected prospect fields",
          description:
            "Omitted fields are unchanged. Address fields are merged; a services array replaces the existing array.",
          requestBody: {
            required: true,
            content: json(z.toJSONSchema(prospectPatchSchema, { io: "input" })),
          },
          responses: { "200": response("Updated", updated), ...errors },
        },
        delete: {
          summary: "Delete prospect and all its demos and files",
          description:
            "Cancel active generation first. If cleanup fails, retry the request.",
          responses: {
            "200": response("Deleted"),
            "409": response("Generation is queued or running"),
            ...errors,
          },
        },
      },
      "/prospects/{id}/demos": {
        parameters: [id],
        get: {
          summary: "List a prospect's demos",
          responses: {
            "200": response("Demos", {
              type: "array",
              items: { $ref: "#/components/schemas/Demo" },
            }),
            ...errors,
          },
        },
        post: {
          summary: "Create a demo for a prospect",
          description:
            "Each demo has a unique public slug and uses the prospect business details and shared files.",
          requestBody: {
            required: true,
            content: json({
              type: "object",
              required: ["slug"],
              properties: {
                slug,
                settings,
              },
            }),
          },
          responses: {
            "201": response("Created demo", {
              $ref: "#/components/schemas/Demo",
            }),
            "409": response("Subdomain already in use"),
            ...errors,
          },
        },
      },
      "/prospects/{id}/outreach/generate": {
        parameters: [id],
        post: {
          summary: "Draft an initial outreach message with Avo",
          description:
            "Uses the supplied current business details, services and notes. Defaults to an Instagram direct message; instructions can request email. Returns the opener variant and an email subject when applicable. The result is not saved or sent.",
          requestBody: {
            required: true,
            content: json(
              z.toJSONSchema(outreachRequestSchema, { io: "input" }),
            ),
          },
          responses: {
            "200": response(
              "Generated draft",
              z.toJSONSchema(outreachResultSchema),
            ),
            "502": response("Generation failed"),
            ...errors,
          },
        },
      },
      "/prospects/{id}/services": {
        parameters: [id],
        get: {
          summary: "List prospect services",
          responses: {
            "200": response("Services", {
              type: "array",
              items: z.toJSONSchema(prospectServiceRecordSchema),
            }),
            ...errors,
          },
        },
        post: {
          summary: "Create a prospect service",
          requestBody: {
            required: true,
            content: json(z.toJSONSchema(prospectServiceSchema.strict())),
          },
          responses: {
            "201": response(
              "Created service",
              z.toJSONSchema(prospectServiceRecordSchema),
            ),
            ...errors,
          },
        },
        put: {
          summary: "Replace the prospect service list",
          description:
            "Keep existing _id values to update services; omit _id to create a service. Omitted services are removed.",
          requestBody: {
            required: true,
            content: json({
              type: "object",
              required: ["services"],
              properties: {
                services: {
                  type: "array",
                  maxItems: 50,
                  items: z.toJSONSchema(prospectServiceInputSchema),
                },
              },
            }),
          },
          responses: {
            "200": response("Updated services", {
              type: "array",
              items: z.toJSONSchema(prospectServiceRecordSchema),
            }),
            "409": response("Cannot remove the last service while demos exist"),
            ...errors,
          },
        },
      },
      "/prospects/{id}/services/{serviceId}": {
        parameters: [
          id,
          {
            name: "serviceId",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        get: {
          summary: "Get a prospect service",
          responses: {
            "200": response(
              "Service",
              z.toJSONSchema(prospectServiceRecordSchema),
            ),
            ...errors,
          },
        },
        put: {
          summary: "Replace a prospect service",
          requestBody: {
            required: true,
            content: json(z.toJSONSchema(prospectServiceSchema.strict())),
          },
          responses: { "200": response("Updated", updated), ...errors },
        },
        patch: {
          summary: "Update a prospect service",
          requestBody: {
            required: true,
            content: json(
              z.toJSONSchema(prospectServiceSchema.partial().strict()),
            ),
          },
          responses: { "200": response("Updated", updated), ...errors },
        },
        delete: {
          summary: "Delete a prospect service",
          responses: {
            "204": { description: "Deleted" },
            "409": response("Cannot remove the last service while demos exist"),
            ...errors,
          },
        },
      },
      "/prospects/{id}/assets": {
        parameters: [id],
        get: {
          summary: "List prospect assets",
          responses: {
            "200": response("Assets", {
              type: "array",
              items: { $ref: "#/components/schemas/Asset" },
            }),
            ...errors,
          },
        },
        post: {
          summary: "Upload a file or import a URL",
          description:
            "Maximum 10 MB. Logos accept PNG, JPEG, GIF or WebP. Additional files accept other formats as private downloads. URL imports follow up to three public redirects. Uploads with kind=logo set the prospect's logo.",
          requestBody: {
            required: true,
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  required: ["kind", "file"],
                  properties: {
                    kind: { type: "string", enum: ["logo", "additional"] },
                    file: { type: "string", format: "binary" },
                  },
                },
              },
              ...json({
                type: "object",
                required: ["kind", "url"],
                properties: {
                  kind: { type: "string", enum: ["logo", "additional"] },
                  url: { type: "string", format: "uri" },
                },
              }),
            },
          },
          responses: {
            "201": response("Uploaded asset", {
              $ref: "#/components/schemas/Asset",
            }),
            ...errors,
          },
        },
      },
      "/prospects/{id}/assets/{assetId}": {
        parameters: [id, assetId],
        put: {
          summary: "Rename a prospect file",
          requestBody: {
            required: true,
            content: json({
              type: "object",
              required: ["name"],
              properties: {
                name: { type: "string", minLength: 1, maxLength: 200 },
              },
              additionalProperties: false,
            }),
          },
          responses: { "200": response("Updated", updated), ...errors },
        },
        patch: {
          summary: "Rename a prospect file",
          requestBody: {
            required: true,
            content: json({
              type: "object",
              required: ["name"],
              properties: {
                name: { type: "string", minLength: 1, maxLength: 200 },
              },
              additionalProperties: false,
            }),
          },
          responses: { "200": response("Updated", updated), ...errors },
        },
        get: {
          summary: "Download a prospect asset",
          responses: {
            "200": {
              description: "File bytes",
              content: {
                "application/octet-stream": {
                  schema: { type: "string", format: "binary" },
                },
              },
            },
            ...errors,
          },
        },
        delete: {
          summary: "Delete an unused prospect asset",
          description:
            "Deletes the file and its asset record. Deleting the current logo also clears it from the prospect. Assets referenced in a draft or published site cannot be deleted.",
          responses: {
            "204": { description: "Asset deleted" },
            "409": response("Asset is still in use"),
            ...errors,
          },
        },
      },
      "/demos": {
        get: {
          summary: "List demos",
          responses: {
            "200": response("Demos", {
              type: "array",
              items: { $ref: "#/components/schemas/Demo" },
            }),
            ...errors,
          },
        },
      },
      "/demos/{id}": {
        parameters: [id],
        get: {
          summary: "Get a demo",
          responses: {
            "200": response("Demo", {
              $ref: "#/components/schemas/Demo",
            }),
            ...errors,
          },
        },
        put: {
          summary: "Update demo settings",
          requestBody: {
            required: true,
            content: json(z.toJSONSchema(prospectDemoSettingsSchema)),
          },
          responses: { "200": response("Updated", updated), ...errors },
        },
        delete: {
          summary: "Delete a demo",
          description:
            "Deletes the demo pages and generation jobs. The prospect and its shared files remain. Generation must finish before deletion.",
          responses: {
            "204": { description: "Demo deleted" },
            "409": response("Generation is queued or running"),
            ...errors,
          },
        },
      },
      "/demos/{id}/draft": {
        parameters: [id],
        delete: {
          summary: "Discard a demo draft",
          description:
            "Deletes the draft so the next generation starts from scratch. The published site and demo settings are preserved. Generation must finish or be cancelled first.",
          responses: {
            "204": { description: "Draft discarded" },
            "409": response("Generation is active or the demo changed"),
            ...errors,
          },
        },
        put: {
          summary: "Save a draft with optimistic revision",
          requestBody: {
            required: true,
            content: json({
              type: "object",
              required: ["home", "booking", "prospect", "settings", "revision"],
              properties: {
                home: {},
                booking: {},
                prospect: siteProspect,
                settings,
                revision: { type: "integer", minimum: 0 },
              },
            }),
          },
          responses: {
            "200": response("Saved"),
            "409": response("Revision conflict"),
            ...errors,
          },
        },
      },
      "/demos/{id}/generate": {
        parameters: [id],
        post: {
          summary: "Queue demo generation",
          requestBody: {
            required: true,
            content: json({
              type: "object",
              properties: { instruction: { type: "string", maxLength: 10000 } },
            }),
          },
          responses: {
            "202": response("Generation job queued", {
              $ref: "#/components/schemas/GenerationJob",
            }),
            ...errors,
          },
        },
      },
      "/demos/jobs/{id}": {
        parameters: [id],
        get: {
          summary: "Get a generation job",
          responses: {
            "200": response("Generation job", {
              $ref: "#/components/schemas/GenerationJob",
            }),
            ...errors,
          },
        },
      },
      "/demos/jobs/{id}/cancel": {
        parameters: [id],
        post: {
          summary: "Cancel a queued or running generation job",
          description:
            "Cancelling invalidates the in-progress draft. Already completed or failed jobs cannot be cancelled.",
          responses: {
            "200": response("Job cancelled"),
            "409": response("Job has already finished"),
            ...errors,
          },
        },
      },
      "/demos/{id}/publish": {
        parameters: [id],
        post: {
          summary: "Publish the current draft",
          responses: { "200": response("Published", updated), ...errors },
        },
      },
      "/demos/{id}/deactivate": {
        parameters: [id],
        post: {
          summary: "Deactivate a published demo",
          responses: { "200": response("Deactivated", updated), ...errors },
        },
      },
    },
  });
}
