import { getOrganizationIdAndSlug, getServicesContainer } from "@/app/utils";
import {
  checkRateLimit,
  isImageGenerationEnabled,
  type BuilderAICapabilitiesResponse,
  type BuilderKind,
} from "@hacado/ai-builder-core";
import { createEmailBuilderAIAdapter } from "@hacado/ai-builder-email/server";
import { createPageBuilderAIAdapter } from "@hacado/ai-builder-page/server";
import { createTextMessageBuilderAIAdapter } from "@hacado/ai-builder-text-message";
import { getAppBlockCatalog } from "@hacado/app-store/blocks/ai-catalog";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PAGE_DOCUMENT_ACTIONS = [
  {
    id: "improve_page",
    label: "Improve this document",
    labelKey: "builder.ai.actions.improveDocument",
    kind: "generative",
  },
  {
    id: "generate_missing",
    label: "Generate missing content",
    labelKey: "builder.ai.actions.generateMissing",
    kind: "generative",
  },
  {
    id: "make_professional",
    label: "Make more professional",
    labelKey: "builder.ai.actions.makeProfessional",
    kind: "generative",
  },
];

const TEXT_MESSAGE_DOCUMENT_ACTIONS = [
  {
    id: "shorten",
    label: "Shorten",
    labelKey: "builder.ai.actions.shorten",
    kind: "generative",
  },
  {
    id: "rewrite",
    label: "Rewrite",
    labelKey: "builder.ai.actions.rewrite",
    kind: "generative",
  },
  {
    id: "friendlier",
    label: "Make friendlier",
    labelKey: "builder.ai.actions.friendlier",
    kind: "generative",
  },
  {
    id: "make_professional",
    label: "Make more professional",
    labelKey: "builder.ai.actions.makeProfessional",
    kind: "generative",
  },
  {
    id: "ensure_variables",
    label: "Use template variables",
    labelKey: "builder.ai.actions.ensureVariables",
    kind: "generative",
  },
];

/**
 * @openapi
 * tags:
 *   - Builder AI
 * summary: Get builder AI capabilities
 * description: Returns builder-level context and actions, or block capabilities when blockType is provided. Results can include installed app blocks.
 * parameters:
 *   - name: builder
 *     in: query
 *     schema:
 *       type: string
 *       default: page
 *     description: Builder kind, such as page, email, footer, or text-message.
 *   - name: blockType
 *     in: query
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: Builder or block capabilities.
 *     content:
 *       application/json:
 *         schema:
 *           x-typescript-schema:
 *             module: "@hacado/ai-builder-core"
 *             export: BuilderAICapabilitiesResponse
 *           x-typescript-component: BuilderAICapabilitiesResponse
 *   "429":
 *     description: Rate limit exceeded.
 *   "500":
 *     description: Failed to load capabilities.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/builder-ai/capabilities")("GET");

  try {
    const { organizationId } = await getOrganizationIdAndSlug();
    const rate = checkRateLimit({
      key: `builder-ai-capabilities:${organizationId}`,
      limit: 120,
      windowMs: 60_000,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429 },
      );
    }

    const builder = (request.nextUrl.searchParams.get("builder") ||
      "page") as BuilderKind;

    const blockType = request.nextUrl.searchParams.get("blockType");
    const services = await getServicesContainer();
    const apps =
      builder === "email" || builder === "text-message"
        ? []
        : (
            await services.connectedAppsService.getAppsByScope("ui-components")
          ).map((app) => ({
            appId: String(app._id),
            appName: app.name,
          }));

    const adapter =
      builder === "text-message"
        ? createTextMessageBuilderAIAdapter()
        : builder === "email"
          ? createEmailBuilderAIAdapter()
          : createPageBuilderAIAdapter({
              builder,
              additionalBlocks: getAppBlockCatalog(apps, builder),
            });

    if (blockType) {
      const capabilities = await adapter.getBlockAICapabilities({ blockType });
      return NextResponse.json({
        builder,
        blockType,
        capabilities,
        imageGenerationEnabled: isImageGenerationEnabled(),
      } satisfies BuilderAICapabilitiesResponse);
    }

    const context = await adapter.getBuilderContext();

    return NextResponse.json({
      ...context,
      imageGenerationEnabled: isImageGenerationEnabled(),
      documentActions:
        builder === "text-message"
          ? TEXT_MESSAGE_DOCUMENT_ACTIONS
          : PAGE_DOCUMENT_ACTIONS,
    } satisfies BuilderAICapabilitiesResponse);
  } catch (error) {
    logger.error({ err: error }, "builder-ai capabilities failed");
    return NextResponse.json(
      { error: "Failed to load capabilities" },
      { status: 500 },
    );
  }
}
