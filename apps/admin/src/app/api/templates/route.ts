import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { customTextTemplatesAllowed } from "@/lib/sms/custom-text-templates";
import { templateSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/templates";
import { getLoggerFactory } from "@hacado/logger";
import { templateSchema } from "@hacado/types/templates";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-cache";
export const revalidate = 10;

/**
 * @openapi
 * tags:
 *   - Templates
 * summary: List templates
 * description: Text-message templates are excluded when custom text templates are unavailable.
 * parameters:
 *   - name: page
 *     in: query
 *     description: One-based page number.
 *     schema:
 *       type: integer
 *       default: 1
 *   - name: limit
 *     in: query
 *     description: Page size.
 *     schema:
 *       type: integer
 *       default: 10
 *   - name: search
 *     in: query
 *     description: Search text.
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     description: JSON array of sort options.
 *     schema:
 *       type: string
 *   - name: type
 *     in: query
 *     description: Comma-separated communication channels.
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: A page of templates.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/TemplateListResponse"
 *             total:
 *               type: integer
 *           additionalProperties: true
 * x-hacado-components:
 *   TemplateInput:
 *     x-zod-schema:
 *       module: "@hacado/types/templates"
 *       export: templateSchema
 *   TemplateResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/templates"
 *       export: Template
 *   TemplateListResponse:
 *     x-typescript-schema:
 *       module: "@hacado/types/templates"
 *       export: TemplateListModel
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/templates")("GET");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing templates API request",
  );

  const params = templateSearchParamsLoader(request.nextUrl.searchParams);

  const page = params.page;
  const search = params.search ?? undefined;
  const limit = params.limit;
  const sort = params.sort;
  const allowTextTemplates = await customTextTemplatesAllowed();
  const type = (params.type ?? []).filter(
    (channel) => allowTextTemplates || channel !== "text-message",
  );

  const offset = (page - 1) * limit;

  logger.debug(
    {
      page,
      search,
      limit,
      sort,
      type,
      offset,
    },
    "Fetching templates with parameters",
  );

  const res = await servicesContainer.templatesService.getTemplates({
    offset,
    limit,
    search,
    sort,
    type: type.length > 0 ? type : ["email"],
  });

  logger.debug(
    {
      total: res.total,
      count: res.items.length,
    },
    "Successfully retrieved templates",
  );

  const headers = new Headers();
  headers.append("Cache-Control", "private, max-age=10");

  return NextResponse.json(res, { headers });
}

/**
 * @openapi
 * tags:
 *   - Templates
 * summary: Create a template
 * description: Text-message templates require custom text templates to be allowed.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/TemplateInput"
 * responses:
 *   "200":
 *     description: Created template.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/TemplateResponse"
 *   "400":
 *     description: Invalid request.
 *   "403":
 *     description: Custom text templates are unavailable.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/templates")("POST");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
    },
    "Processing create template API request",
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
  const template = await servicesContainer.templatesService.createTemplate(
    data,
    actor,
  );

  return NextResponse.json(template);
}
