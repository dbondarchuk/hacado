import {
  editorAgentJobTools,
  runWithAvoAgentDeps,
  type AvoAgentToolDeps,
} from "@hacado/ai-avo";
import {
  assertDocumentRevision,
  loadBusinessContext,
  resolveContentLanguage,
  runBuilderAIOrchestrator,
  type BuilderAIChatRequest,
  type ToolResultCache,
} from "@hacado/ai-builder-core";
import {
  buildEmailSystemPrompt,
  createEmailBuilderAIAdapter,
  EMAIL_QUALITY_NUDGE,
  emailHasBlockingQualityIssue,
  emailNeedsQualityFix,
  emailQualityDiagnostics,
  emailQualityIssue,
} from "@hacado/ai-builder-email/server";
import {
  buildPageSystemPrompt,
  createPageBuilderAIAdapter,
  searchLiveDesignPatterns,
} from "@hacado/ai-builder-page/server";
import {
  buildTextMessageSystemPrompt,
  createTextMessageBuilderAIAdapter,
  TEXT_MESSAGE_QUALITY_NUDGE,
  textMessageNeedsQualityFix,
} from "@hacado/ai-builder-text-message";
import { getAppBlockCatalog } from "@hacado/app-store/blocks/ai-catalog";
import { getRedisClient } from "@hacado/services/bullmq";
import type { IServicesContainer } from "@hacado/types/services";

export async function runBackgroundBuilderTurn(input: {
  request: BuilderAIChatRequest;
  organizationId: string;
  services: IServicesContainer;
  agentDeps: AvoAgentToolDeps;
  signal: AbortSignal;
  localizedStrings: { offTopicRefusal: string; missingProposal: string };
  onEvent: (type: string, data: unknown) => void;
}) {
  const { request: body, services, signal, organizationId } = input;
  if (!assertDocumentRevision(body.document, body.documentRevision).ok) {
    throw new Error("stale_revision");
  }

  const builder = body.builder;
  const isTextMessage = builder === "text-message";
  const isEmail = builder === "email";
  const apps =
    body.apps ??
    (isEmail || isTextMessage
      ? []
      : (
          await services.connectedAppsService.getAppsByScope("ui-components")
        ).map((app) => ({ appId: String(app._id), appName: app.name })));

  const adapter = isTextMessage
    ? createTextMessageBuilderAIAdapter()
    : isEmail
      ? createEmailBuilderAIAdapter()
      : createPageBuilderAIAdapter({
          builder,
          additionalBlocks: getAppBlockCatalog(apps, builder),
        });

  const business = await loadBusinessContext(services);
  const language = resolveContentLanguage({
    documentLanguage: body.documentSettings?.language,
    brandLanguage:
      typeof business.brand?.language === "string"
        ? business.brand.language
        : null,
  });

  const systemPrompt = isTextMessage
    ? buildTextMessageSystemPrompt(language)
    : isEmail
      ? buildEmailSystemPrompt(language)
      : buildPageSystemPrompt(
          builder === "footer" ? "footer" : "page",
          language,
        );

  const cache: ToolResultCache = {
    get: (key) => getRedisClient().get(key),
    async set(key, value, ttlSeconds) {
      await getRedisClient().set(key, value, "EX", ttlSeconds);
    },
  };

  return runWithAvoAgentDeps(input.agentDeps, () =>
    runBuilderAIOrchestrator(body, {
      adapter,
      organizationId,
      language,
      systemPrompt,
      abortSignal: signal,
      onEvent: (event) => {
        if (event.type === "step") input.onEvent("step", event);
        else if (event.type === "text-delta") {
          input.onEvent("text-delta", { text: event.text });
        }
      },
      localizedStrings: input.localizedStrings,
      services,
      cache,
      extraJobTools: editorAgentJobTools({
        signal,
        language,
        onEvent: (event, data) => {
          if (event === "avo.media") input.onEvent("media", data);
          else if (
            event === "avo.progress" &&
            data &&
            typeof data === "object"
          ) {
            const progress = data as { labelKey?: string; label?: string };
            input.onEvent("step", {
              type: "step",
              id: crypto.randomUUID(),
              label: progress.label || "",
              labelKey: progress.labelKey,
              phase: "start",
            });
          }
        },
      }),
      searchDesignPatterns:
        isEmail || isTextMessage
          ? undefined
          : ({ query, limit }) =>
              searchLiveDesignPatterns({
                document: body.document,
                query,
                limit,
              }),
      qualityGate: isTextMessage
        ? {
            needsFix: (quality) =>
              textMessageNeedsQualityFix({
                ...quality,
                args: body.args,
                language,
              }),
            nudge: TEXT_MESSAGE_QUALITY_NUDGE,
          }
        : isEmail
          ? {
              needsFix: emailNeedsQualityFix,
              blocksProposal: emailHasBlockingQualityIssue,
              getIssue: emailQualityIssue,
              getDiagnostics: emailQualityDiagnostics,
              nudge: EMAIL_QUALITY_NUDGE,
            }
          : undefined,
      maxToolIterations: 12,
      maxCorrections: 2,
    }),
  );
}
