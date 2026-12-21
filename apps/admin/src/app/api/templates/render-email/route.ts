import { buildDemoTemplateArguments } from "@/app/api/templates/demo-arguments";
import { getAllTemplates } from "@/app/dashboard/templates/utils";
import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { TReaderBlock } from "@hacado/builder/reader";
import { renderToStaticMarkup } from "@hacado/email-builder/static";
import { getLoggerFactory } from "@hacado/logger";
import { isValidObjectId } from "@hacado/types/utils";
import { templateSafeWithError } from "@hacado/utils/string";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Templates
 * summary: Render an email template preview
 * description: Supply templateId or builtinId. If both are provided, templateId takes precedence. The preview uses demo arguments.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         properties:
 *           templateId:
 *             type: string
 *           builtinId:
 *             type: string
 * responses:
 *   "200":
 *     description: Rendered preview.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - subject
 *             - html
 *             - args
 *           properties:
 *             subject:
 *               type: string
 *             html:
 *               type: string
 *             args:
 *               $ref: "#/components/schemas/TemplateArgumentsResponse"
 *   "400":
 *     description: Invalid request, template, or rendering failure.
 *   "404":
 *     description: Email template not found.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/templates-render-email")("POST");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  try {
    const body = (await request.json()) as {
      templateId?: unknown;
      builtinId?: unknown;
    };

    const templateId =
      typeof body.templateId === "string" && body.templateId.trim()
        ? body.templateId.trim()
        : undefined;

    const builtinId =
      typeof body.builtinId === "string" && body.builtinId.trim()
        ? body.builtinId.trim()
        : undefined;

    if (!templateId && !builtinId) {
      return NextResponse.json(
        {
          error: "templateId or builtinId is required",
          code: "missing_required_parameter",
          success: false,
        },
        { status: 400 },
      );
    }

    const services = await getServicesContainer();
    const { language } =
      await services.configurationService.getConfiguration("brand");

    let subject: string | undefined;
    let document: TReaderBlock | undefined;

    if (templateId) {
      if (!isValidObjectId(templateId)) {
        return NextResponse.json(
          {
            error: "Invalid templateId",
            code: "invalid_parameter",
            success: false,
          },
          { status: 400 },
        );
      }

      const stored = await services.templatesService.getTemplate(templateId);

      if (!stored || stored.type !== "email") {
        return NextResponse.json(
          {
            error: "Email template not found",
            code: "not_found",
            success: false,
          },
          { status: 404 },
        );
      }

      if (typeof stored.subject !== "string") {
        return NextResponse.json(
          {
            error: "Email template subject is missing",
            code: "invalid_template",
            success: false,
          },
          { status: 400 },
        );
      }

      subject = stored.subject;
      document = stored.value as TReaderBlock;
    } else if (builtinId) {
      const builtins = await getAllTemplates("email", language);
      const match = builtins.find((item) => item.id === builtinId);

      if (!match || match.template.type !== "email") {
        return NextResponse.json(
          {
            error: "Built-in email template not found",
            code: "not_found",
            success: false,
          },
          { status: 404 },
        );
      }

      subject = match.template.subject;
      document = match.template.value as TReaderBlock;
    }

    if (typeof subject !== "string" || !document) {
      return NextResponse.json(
        {
          error: "Email template is incomplete",
          code: "invalid_template",
          success: false,
        },
        { status: 400 },
      );
    }

    const args = await buildDemoTemplateArguments();
    const renderedSubject = templateSafeWithError(subject, args, true);
    const html = await renderToStaticMarkup({
      document,
      args,
    });

    return NextResponse.json({
      subject: renderedSubject,
      html,
      args,
    });
  } catch (error) {
    logger.warn({ error }, "Failed to render email template preview");

    return NextResponse.json(
      {
        error: "Failed to render email template",
        code: "render_failed",
        success: false,
      },
      { status: 400 },
    );
  }
}
