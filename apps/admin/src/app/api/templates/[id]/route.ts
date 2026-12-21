import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { customTextTemplatesAllowed } from "@/lib/sms/custom-text-templates";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { templateSchema } from "@hacado/types/templates";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-cache";
export const revalidate = 10;

/**
 * @openapi
 * tags:
 *   - Templates
 * summary: Get a template
 * responses:
 *   "200":
 *     description: Template.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/TemplateResponse"
 *   "404":
 *     description: Template not found.
 * x-hacado-components:
 *   TemplateInput:
 *     x-zod-schema:
 *       module: "@hacado/types/templates"
 *       export: templateSchema
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/templates/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/templates/[id]")("GET");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      templateId: id,
    },
    "Processing template by ID API request",
  );

  const template = await servicesContainer.templatesService.getTemplate(id);

  if (!template) {
    logger.warn({ templateId: id }, "Template not found");
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }

  logger.debug(
    {
      templateId: id,
      templateName: template.name,
      templateType: template.type,
    },
    "Successfully retrieved template",
  );

  const headers = new Headers();
  headers.append("Cache-Control", "private, max-age=10");

  return NextResponse.json(template, { headers });
}

/**
 * @openapi
 * tags:
 *   - Templates
 * summary: Update a template
 * description: Text-message templates require custom text templates to be allowed.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/TemplateInput"
 * responses:
 *   "200":
 *     description: Updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request.
 *   "403":
 *     description: Custom text templates are unavailable.
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/templates/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/templates/[id]")("PUT");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      templateId: id,
    },
    "Processing update template by ID API request",
  );

  const body = await request.json();
  const { data, success, error } = templateSchema.safeParse(body);

  if (!success) {
    return NextResponse.json(
      { error: error.message, code: "invalid_request", success: false },
      { status: 400 },
    );
  }

  if (data.type === "text-message" && !(await customTextTemplatesAllowed())) {
    return NextResponse.json(
      { error: "Forbidden", code: "forbidden", success: false },
      { status: 403 },
    );
  }

  const actor = await getActor();
  await servicesContainer.templatesService.updateTemplate(id, data, actor);
  logger.debug("Template updated successfully", {
    templateId: id,
    templateName: data.name,
    templateType: data.type,
  });

  return NextResponse.json(okStatus);
}

/**
 * @openapi
 * tags:
 *   - Templates
 * summary: Delete a template
 * responses:
 *   "200":
 *     description: Deleted template.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/TemplateResponse"
 *   "404":
 *     description: Template not found.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/templates/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/templates/[id]")("DELETE");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      templateId: id,
    },
    "Processing delete template by ID API request",
  );

  const actor = await getActor();
  const result = await servicesContainer.templatesService.deleteTemplate(
    id,
    actor,
  );

  if (!result) {
    logger.warn({ templateId: id }, "Template not found");
    return NextResponse.json(
      { error: "Template not found", code: "not_found", success: false },
      { status: 404 },
    );
  }

  logger.debug("Template deleted successfully", {
    templateId: id,
  });

  return NextResponse.json(result);
}
