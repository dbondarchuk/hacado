import { randomUUID } from "node:crypto";

import {
  AVO_SSE_PROGRESS,
  formatAppAgentId,
  isPlatformAgentId,
  parseAppAgentId,
  type AvoAgentListItem,
  type AvoAgentRunInput,
  type AvoAgentRunResult,
  type AvoAgentToolDeps,
} from "@hacado/ai-avo";
import {
  computeDocumentRevision,
  runBuilderAIOrchestrator,
  type BuilderDocumentSettings,
  type BuilderKind,
} from "@hacado/ai-builder-core";
import {
  buildEmailSystemPrompt,
  createEmailBuilderAIAdapter,
  EMAIL_QUALITY_NUDGE,
  emailNeedsQualityFix,
} from "@hacado/ai-builder-email";
import {
  buildPageSystemPrompt,
  createPageBuilderAIAdapter,
  searchLiveDesignPatterns,
} from "@hacado/ai-builder-page";
import {
  buildTextMessageSystemPrompt,
  createTextMessageBuilderAIAdapter,
  TEXT_MESSAGE_AI_SENTINEL_DOCUMENT,
  TEXT_MESSAGE_QUALITY_NUDGE,
  textMessageNeedsQualityFix,
} from "@hacado/ai-builder-text-message";
import { editorHistoryReducer } from "@hacado/builder/editor-reducer";
import { EmailLayoutDefaultProps } from "@hacado/email-builder/blocks/defaults";
import { getLoggerFactory } from "@hacado/logger";
import { PageLayoutDefaultProps } from "@hacado/page-builder/blocks/defaults";
import type { IAIAgentProvider } from "@hacado/types/apps";
import type { EventSource } from "@hacado/types/events";
import type {
  PageFooterUpdateModel,
  PageUpdateModel,
} from "@hacado/types/pages";
import type { IServicesContainer } from "@hacado/types/services";
import type { TemplateUpdateModel } from "@hacado/types/templates";
import type { SessionUser } from "@hacado/types/users";

const loggerFactory = getLoggerFactory("AdminAPI/avo/specialist-agents");

const PLATFORM_AGENTS: AvoAgentListItem[] = [
  {
    id: "platform:page",
    label: "Create website page",
    description:
      "Design and save a full website page (landing, promo, service, etc.), then return an edit link.",
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        brief: { type: "string" },
        title: { type: "string" },
        slug: { type: "string" },
      },
      required: ["brief"],
    },
  },
  {
    id: "platform:footer",
    label: "Create page footer",
    description: "Design and save a website footer, then return an edit link.",
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        brief: { type: "string" },
        name: { type: "string" },
      },
      required: ["brief"],
    },
  },
  {
    id: "platform:email",
    label: "Create email template",
    description: [
      "Design a full branded email (email-builder document with layout, typography, and design tokens).",
      "Default: save as a template and return editHref.",
      "For one-off customer sends (custom path of avo_proposeSendCommunication): set persist:false;",
      "returns data.subject + data.content without saving, then put those into the propose payload.",
    ].join(" "),
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        brief: { type: "string" },
        name: { type: "string" },
        persist: {
          type: "boolean",
          description:
            "When false, design only (no template save). Use for composing a custom customer email to propose/send.",
        },
      },
      required: ["brief"],
    },
  },
  {
    id: "platform:text-message",
    label: "Create text message template",
    description:
      "Write and save an SMS / text-message template (Mustache), then return an edit link.",
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        brief: { type: "string" },
        name: { type: "string" },
      },
      required: ["brief"],
    },
  },
];

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function emptyPageDocument() {
  return {
    id: randomUUID(),
    type: "PageLayout" as const,
    data: {
      fontFamily: PageLayoutDefaultProps.fontFamily,
      fullWidth: PageLayoutDefaultProps.fullWidth,
      children: [] as unknown[],
    },
  };
}

function emptyEmailDocument() {
  return {
    id: randomUUID(),
    type: "EmailLayout" as const,
    data: {
      ...EmailLayoutDefaultProps,
      children: [] as unknown[],
      padding: { ...EmailLayoutDefaultProps.padding },
    },
  };
}

function materializeDocument(
  document: unknown,
  operations: Array<{ type: string; value: unknown }>,
): unknown {
  let current = structuredClone(document) as never;
  let selectedBlockId: string | null = null;

  for (const operation of operations) {
    const result = editorHistoryReducer(
      current,
      selectedBlockId,
      operation as never,
    );

    if (!result) {
      throw new Error(`Failed to apply editor operation: ${operation.type}`);
    }

    current = result.document as never;
    selectedBlockId = result.selectedBlockId;
  }

  return current;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function runPlatformBuilderAgent(input: {
  kind: Extract<BuilderKind, "page" | "footer" | "email" | "text-message">;
  brief: string;
  hints: Record<string, unknown>;
  services: IServicesContainer;
  actor: EventSource;
  language: string;
  organizationId: string;
  signal?: AbortSignal;
  onEvent?: (event: string, data: unknown) => void;
}): Promise<AvoAgentRunResult> {
  const logger = loggerFactory("runPlatformBuilderAgent");
  const {
    kind,
    brief,
    hints,
    services,
    actor,
    language,
    organizationId,
    signal,
    onEvent,
  } = input;

  const connectedApps =
    kind === "email" || kind === "text-message"
      ? []
      : (
          await services.connectedAppsService.getAppsByScope("ui-components")
        ).map((app) => ({
          appId: String(app._id),
          appName: app.name,
        }));

  const adapter =
    kind === "text-message"
      ? createTextMessageBuilderAIAdapter()
      : kind === "email"
        ? createEmailBuilderAIAdapter()
        : createPageBuilderAIAdapter({
            builder: kind,
            apps: connectedApps,
          });

  const document =
    kind === "text-message"
      ? structuredClone(TEXT_MESSAGE_AI_SENTINEL_DOCUMENT)
      : kind === "email"
        ? emptyEmailDocument()
        : emptyPageDocument();

  const documentRevision = computeDocumentRevision(document);
  const hintedTitle = asString(hints.title);
  const hintedName = asString(hints.name);
  const hintedSlug = asString(hints.slug);

  const initialSettings: BuilderDocumentSettings | undefined =
    kind === "page"
      ? {
          ...(hintedTitle ? { title: hintedTitle } : {}),
          ...(hintedSlug ? { slug: hintedSlug } : {}),
        }
      : kind === "footer" || kind === "email" || kind === "text-message"
        ? {
            ...(hintedName || hintedTitle
              ? { name: hintedName || hintedTitle }
              : {}),
          }
        : undefined;

  onEvent?.(AVO_SSE_PROGRESS, {
    phase: "agent",
    stepPhase: "start",
    label:
      kind === "page"
        ? "Designing page…"
        : kind === "footer"
          ? "Designing footer…"
          : kind === "email"
            ? "Designing email…"
            : "Writing text template…",
  });

  const systemPrompt =
    kind === "text-message"
      ? buildTextMessageSystemPrompt(language)
      : kind === "email"
        ? buildEmailSystemPrompt(language)
        : buildPageSystemPrompt(
            kind === "footer" ? "footer" : "page",
            language,
          );

  const response = await runBuilderAIOrchestrator(
    {
      builder: kind,
      document: document as never,
      documentRevision,
      selection: {
        builder: kind,
        documentRevision,
        selectionType: "document",
        selectedBlockIds: [],
        selectedBlockTypes: [],
      },
      message: brief,
      actionId: "create",
      documentSettings: initialSettings,
    },
    {
      adapter,
      organizationId,
      language,
      systemPrompt,
      abortSignal: signal,
      services,
      searchDesignPatterns:
        kind === "email" || kind === "text-message"
          ? undefined
          : ({ query, limit }) =>
              searchLiveDesignPatterns({
                document,
                query,
                limit,
              }),
      qualityGate:
        kind === "text-message"
          ? {
              needsFix: (gateInput) =>
                textMessageNeedsQualityFix({
                  ...gateInput,
                  language,
                }),
              nudge: TEXT_MESSAGE_QUALITY_NUDGE,
            }
          : kind === "email"
            ? {
                needsFix: emailNeedsQualityFix,
                nudge: EMAIL_QUALITY_NUDGE,
              }
            : undefined,
      maxToolIterations: 12,
      maxCorrections: 2,
      onEvent: (event) => {
        if (event.type === "step") {
          onEvent?.(AVO_SSE_PROGRESS, {
            phase: "agent",
            stepPhase: "start",
            label: event.label ?? "Working…",
            tool: event.tool,
          });
        }
      },
    },
  );

  if (response.status === "waiting_for_user" && response.askUser) {
    return {
      status: "waiting_for_user",
      askUser: response.askUser,
      text: response.text,
    };
  }

  if (response.askUser) {
    return {
      status: "waiting_for_user",
      askUser: response.askUser,
      text: response.text,
    };
  }

  const settings = {
    ...initialSettings,
    ...response.settingsProposal?.settings,
  };

  const shouldPersist = kind === "email" ? hints.persist !== false : true;

  if (shouldPersist) {
    onEvent?.(AVO_SSE_PROGRESS, {
      phase: "agent",
      stepPhase: "start",
      label: "Saving…",
    });
  }

  try {
    if (kind === "text-message") {
      const name =
        asString(settings.name) ||
        hintedName ||
        hintedTitle ||
        "Text message template";

      const value = asString(settings.value);

      if (!value) {
        return {
          status: "error",
          message: "Text message agent did not produce a template body",
        };
      }

      const template: TemplateUpdateModel = {
        type: "text-message",
        name,
        value,
      };

      const created = await services.templatesService.createTemplate(
        template,
        actor,
      );

      return {
        status: "completed",
        id: created._id,
        title: created.name,
        editHref: `/dashboard/templates/${created._id}`,
        summary: response.settingsProposal?.summary || response.text,
      };
    }

    if (kind === "email") {
      const name =
        asString(settings.name) ||
        hintedName ||
        hintedTitle ||
        "Email template";

      const subject = asString(settings.subject) || name;
      const content = response.proposal?.operations?.length
        ? materializeDocument(document, response.proposal.operations as never)
        : document;

      const persist = hints.persist !== false;
      const summary = response.proposal?.summary || response.text;

      if (!persist) {
        onEvent?.(AVO_SSE_PROGRESS, {
          phase: "agent",
          stepPhase: "done",
          label: "Email designed",
        });

        return {
          status: "completed",
          title: name,
          summary,
          data: {
            subject,
            content,
            persist: false,
          },
        };
      }

      const template: TemplateUpdateModel = {
        type: "email",
        name,
        subject,
        value: content,
      };

      const created = await services.templatesService.createTemplate(
        template,
        actor,
      );

      return {
        status: "completed",
        id: created._id,
        title: created.name,
        editHref: `/dashboard/templates/${created._id}`,
        summary,
        data: {
          subject,
          content,
          persist: true,
        },
      };
    }

    if (kind === "footer") {
      const name =
        asString(settings.name) || hintedName || hintedTitle || "Footer";

      const content = response.proposal?.operations?.length
        ? materializeDocument(document, response.proposal.operations as never)
        : document;

      const footer: PageFooterUpdateModel = { name, content };
      const created = await services.pagesService.createPageFooter(
        footer,
        actor,
      );

      return {
        status: "completed",
        id: created._id,
        title: created.name,
        editHref: `/dashboard/pages/footers/${created._id}`,
        summary: response.proposal?.summary || response.text,
      };
    }

    // page
    const title = asString(settings.title) || hintedTitle || "New page";

    const slug =
      asString(settings.slug) ||
      hintedSlug ||
      slugify(title) ||
      `page-${Date.now()}`;

    const description = asString(settings.description) || `${title} page`;

    const keywords = asString(settings.keywords) || title.toLowerCase();

    const content = response.proposal?.operations?.length
      ? materializeDocument(document, response.proposal.operations as never)
      : document;

    const page: PageUpdateModel = {
      title,
      slug,
      description,
      keywords,
      content,
      published:
        typeof settings.published === "boolean" ? settings.published : true,
      publishDate: settings.publishDate
        ? new Date(settings.publishDate)
        : new Date(),
      ...(settings.headerId ? { headerId: settings.headerId } : {}),
      ...(settings.footerId ? { footerId: settings.footerId } : {}),
      ...(typeof settings.fullWidth === "boolean"
        ? { fullWidth: settings.fullWidth }
        : {}),
      ...(settings.language ? { language: settings.language as never } : {}),
      ...(settings.tags ? { tags: settings.tags } : {}),
      ...(settings.doNotCombine ? { doNotCombine: settings.doNotCombine } : {}),
    };

    const unique = await services.pagesService.checkUniqueSlug(page.slug);

    if (!unique) {
      page.slug = `${page.slug}-${randomUUID().slice(0, 6)}`;
    }

    const created = await services.pagesService.createPage(page, actor);

    return {
      status: "completed",
      id: created._id,
      title: created.title,
      editHref: `/dashboard/pages/${created._id}`,
      summary: response.proposal?.summary || response.text,
      data: { slug: created.slug },
    };
  } catch (error) {
    logger.error(
      { err: error, kind },
      "Failed to persist specialist agent result",
    );

    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Failed to save specialist agent result",
    };
  }
}

async function listAppAgents(
  services: IServicesContainer,
): Promise<AvoAgentListItem[]> {
  const agents: AvoAgentListItem[] = [];

  await services.connectedAppsService.invokeAppsByScope<IAIAgentProvider, void>(
    "ai-agent-provider",
    async (appData, service) => {
      if (typeof service.listAgents !== "function") return;

      const listed = await service.listAgents(appData);

      for (const agent of listed) {
        agents.push({
          id: formatAppAgentId(String(appData._id), agent.id),
          label: agent.label,
          description: agent.description,
          source: "app",
          appId: String(appData._id),
          appName: appData.name,
          inputSchema: agent.inputSchema,
        });
      }
    },
    { ignoreErrors: true },
  );

  return agents;
}

async function runAppAgent(input: {
  services: IServicesContainer;
  agentId: string;
  brief?: string;
  extra?: Record<string, unknown>;
  signal?: AbortSignal;
  onEvent?: (event: string, data: unknown) => void;
  language?: string;
  user: SessionUser;
}): Promise<AvoAgentRunResult> {
  const parsed = parseAppAgentId(input.agentId);

  if (!parsed) {
    return {
      status: "error",
      message: `Invalid app agent id: ${input.agentId}`,
    };
  }

  let result: AvoAgentRunResult | null = null;

  await input.services.connectedAppsService.invokeAppsByScope<
    IAIAgentProvider,
    void
  >(
    "ai-agent-provider",
    async (appData, service) => {
      if (String(appData._id) !== parsed.appId) return;
      if (typeof service.runAgent !== "function") return;

      result = await service.runAgent(
        appData,
        parsed.localAgentId,
        {
          brief: input.brief,
          ...input.extra,
        },
        {
          signal: input.signal,
          onEvent: input.onEvent,
          language: input.language,
          userId: input.user.id,
          memberId: input.user.memberId,
        },
      );
    },
    { ignoreErrors: true },
  );

  if (!result) {
    return {
      status: "error",
      message: `Agent not found or app not installed: ${input.agentId}`,
    };
  }

  return result;
}

export function createAvoAgentToolDeps(input: {
  services: IServicesContainer;
  user: SessionUser;
  actor: EventSource;
  organizationId: string;
}): AvoAgentToolDeps {
  const { services, user, actor, organizationId } = input;

  return {
    async listAgents() {
      const appAgents = await listAppAgents(services);

      return [...PLATFORM_AGENTS, ...appAgents];
    },

    async runAgent(runInput: AvoAgentRunInput): Promise<AvoAgentRunResult> {
      const brief =
        runInput.brief?.trim() || asString(runInput.input?.brief) || "";

      const language = runInput.language ?? "en";
      const extra = { ...(runInput.input ?? {}) };

      if (isPlatformAgentId(runInput.agentId)) {
        if (!brief) {
          return {
            status: "error",
            message: "brief is required for platform create agents",
          };
        }

        const kind = runInput.agentId.replace(/^platform:/, "") as
          | "page"
          | "footer"
          | "email"
          | "text-message";

        return runPlatformBuilderAgent({
          kind,
          brief,
          hints: extra,
          services,
          actor,
          language,
          organizationId,
          signal: runInput.signal,
          onEvent: runInput.onEvent,
        });
      }

      return runAppAgent({
        services,
        agentId: runInput.agentId,
        brief: brief || undefined,
        extra,
        signal: runInput.signal,
        onEvent: runInput.onEvent,
        language,
        user,
      });
    },
  };
}
