import { consoleBasePath } from "@/lib/paths";
import { reservedProspectSlugs } from "@/lib/prospect-slug";
import {
  prospectDemoBriefSchema,
  prospectDemoSlugSchema,
  prospectInternalLinksSchema,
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

const generatedBrief = z.toJSONSchema(prospectDemoBriefSchema);
const brief = {
  ...generatedBrief,
  properties: {
    ...generatedBrief.properties,
    industryTemplate: {
      ...z.toJSONSchema(prospectDemoBriefSchema.shape.industryTemplate),
      description: `Industry supplied to the generator as text. The console offers these catalog IDs: ${suggestedIndustries.join(", ")}. Other nonempty strings up to 120 characters are also accepted; this field does not select a fixed template.`,
      examples: ["hair-salon", "day-spa", "fitness"],
      "x-suggested-values": suggestedIndustries,
    },
  },
};

const slug = {
  ...z.toJSONSchema(prospectDemoSlugSchema),
  not: { enum: reservedProspectSlugs },
  description:
    "A single hostname label. Once the prospect is published and active, its demo is available at the document's x-published-demo-url-template; append book for the booking page. In local development, use x-local-demo-url-template. Inactive demos return 404.",
  examples: ["willow-studio"],
};

const links = z.toJSONSchema(prospectInternalLinksSchema);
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

const update = {
  ...brief,
  properties: { ...brief.properties, internalLinks: links },
};

const site = {
  type: "object",
  properties: { home: {}, booking: {}, brief },
  required: ["home", "booking", "brief"],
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
    "slug",
    "brief",
    "active",
    "revision",
    "createdAt",
    "updatedAt",
  ],
  properties: {
    _id: { type: "string" },
    slug,
    brief,
    internalLinks: links,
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
        Brief: brief,
        InternalLinks: links,
        Asset: asset,
        Prospect: demo,
        GenerationJob: job,
      },
    },
    paths: {
      "/demos": {
        get: {
          summary: "List prospects",
          responses: {
            "200": response("Prospects", {
              type: "array",
              items: { $ref: "#/components/schemas/Prospect" },
            }),
            ...errors,
          },
        },
        post: {
          summary: "Create a prospect",
          requestBody: {
            required: true,
            content: json({
              type: "object",
              required: ["slug", "brief"],
              properties: {
                slug,
                brief,
                internalLinks: links,
              },
            }),
          },
          responses: {
            "201": response("Created prospect", {
              $ref: "#/components/schemas/Prospect",
            }),
            ...errors,
            "409": response("Subdomain already in use"),
          },
        },
      },
      "/demos/{id}": {
        parameters: [id],
        get: {
          summary: "Get a prospect",
          responses: {
            "200": response("Prospect", {
              $ref: "#/components/schemas/Prospect",
            }),
            ...errors,
          },
        },
        put: {
          summary: "Update a prospect brief and optional internal links",
          requestBody: { required: true, content: json(update) },
          responses: { "200": response("Updated", updated), ...errors },
        },
        delete: {
          summary: "Delete a prospect and its files",
          description:
            "Deletes the prospect, its demo pages, generation jobs, and uploaded files. Generation must finish before deletion. If cleanup fails, retry the request.",
          responses: {
            "204": { description: "Prospect deleted" },
            "409": response("Generation is queued or running"),
            ...errors,
          },
        },
      },
      "/demos/{id}/assets": {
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
      "/demos/{id}/assets/{assetId}": {
        parameters: [id, assetId],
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
            "Deletes the file and its asset record. Deleting the current logo also removes it from the prospect brief. Assets referenced elsewhere in the brief, draft, or published site cannot be deleted.",
          responses: {
            "204": { description: "Asset deleted" },
            "409": response("Asset is still in use"),
            ...errors,
          },
        },
      },
      "/demos/{id}/draft": {
        parameters: [id],
        put: {
          summary: "Save a draft with optimistic revision",
          requestBody: {
            required: true,
            content: json({
              type: "object",
              required: ["home", "booking", "brief", "revision"],
              properties: {
                home: {},
                booking: {},
                brief,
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
