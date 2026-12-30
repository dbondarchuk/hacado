import { getAppBlockCatalog } from "@hacado/app-store/blocks/ai-catalog";
import type { IAvoInsightMaterialProvider } from "@hacado/types/apps";
import {
  getMinimumPlanTierForApp,
  meetsMinimumPlanTier,
} from "@hacado/types/billing";
import {
  hasPermission,
  meetsRequiredPermission,
} from "@hacado/utils/permissions";
import { canUseFeature } from "@hacado/utils/subscription";
import { randomUUID } from "node:crypto";
import { assertCanAccessConnectedApp } from "./app-access";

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
  TEXT_MESSAGE_AI_SENTINEL_DOCUMENT,
  TEXT_MESSAGE_QUALITY_NUDGE,
  textMessageNeedsQualityFix,
} from "@hacado/ai-builder-text-message";
import { getAIProvider, resolveModelForTask } from "@hacado/ai-core";
import {
  canAccessAppAiInstance,
  loadOwnerMemberIds,
  resolveAppAiCapabilityAuth,
  resolveConnectedAppTarget,
} from "@hacado/ai-tools";
import { editorHistoryReducer } from "@hacado/builder/editor-reducer";
import { EmailLayoutDefaultProps } from "@hacado/email-builder/blocks/defaults";
import { getLoggerFactory } from "@hacado/logger";
import { PageLayoutDefaultProps } from "@hacado/page-builder/blocks/defaults";
import type { AIAgentDescriptor, IAIAgentProvider } from "@hacado/types/apps";
import { colors, themeColorPresets } from "@hacado/types/configuration/styling";
import type { EventSource } from "@hacado/types/events";
import type {
  PageFooterUpdateModel,
  PageHeaderUpdateModel,
  PageUpdateModel,
} from "@hacado/types/pages";
import {
  pageHeaderLogoNameFontSize,
  pageHeaderLogoSize,
  pageHeaderSchema,
  zPageHeaderBackgroundColor,
} from "@hacado/types/pages";
import type { IServicesContainer } from "@hacado/types/services";
import type { TemplateUpdateModel } from "@hacado/types/templates";
import type { SessionUser } from "@hacado/types/users";
import { customerPageUrl, getWebsiteUrl } from "@hacado/utils/website";
import { buildDemoTemplateArguments } from "./demo-arguments";

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function resolveCustomerPageUrl(
  services: IServicesContainer,
  slug: string,
  published: boolean,
): Promise<string | undefined> {
  if (!published) return undefined;

  try {
    const organization = await services.organizationService.getOrganization();
    if (!organization?.slug) return undefined;

    return customerPageUrl(getWebsiteUrl(organization), slug, true);
  } catch {
    return undefined;
  }
}

function pageChatSummary(input: {
  title: string;
  created: boolean;
  published: boolean;
  publicHref?: string;
}): string {
  const action = input.created ? "Created" : "Updated";
  if (input.published && input.publicHref) {
    return `${action} and published [${input.title}](${input.publicHref}).`;
  }

  return `${action} “${input.title}”.`;
}

function parseJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)```$/m.exec(trimmed);
  const raw = (fenced?.[1] ?? trimmed).trim();

  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");

    if (start < 0 || end <= start) {
      throw new Error("invalid_json");
    }

    return JSON.parse(raw.slice(start, end + 1));
  }
}

function themeColorPresetFor(
  name: (typeof colors)[number],
): (typeof themeColorPresets)[number] {
  return `var(--value-${name}-color)`;
}

function normalizeHeaderColor(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== "string") return undefined;

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const direct = zPageHeaderBackgroundColor.safeParse(trimmed);
  if (direct.success) return direct.data;

  if ((colors as readonly string[]).includes(trimmed)) {
    return themeColorPresetFor(trimmed as (typeof colors)[number]);
  }

  // Hex / named CSS colors are not valid in pageHeaderSchema — drop them.
  return undefined;
}

function normalizeHeaderMenuItem(
  item: unknown,
): Record<string, unknown> | null {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;

  const raw = item as Record<string, unknown>;
  const typeRaw = asString(raw.type).toLowerCase();
  const type =
    typeRaw === "button" || typeRaw === "cta" || typeRaw === "primary"
      ? "button"
      : typeRaw === "spacer"
        ? "spacer"
        : typeRaw === "submenu"
          ? "submenu"
          : typeRaw === "icon"
            ? "icon"
            : "link";

  if (type === "spacer") {
    return { type: "spacer" };
  }

  const label =
    typeof raw.label === "string" || Array.isArray(raw.label)
      ? raw.label
      : asString(raw.text) || asString(raw.title) || "Link";

  if (type === "submenu") {
    const childrenSource = Array.isArray(raw.children) ? raw.children : [];
    const children = childrenSource
      .map(normalizeHeaderMenuItem)
      .filter((item): item is Record<string, unknown> => Boolean(item))
      .map((item) =>
        item.type === "spacer" || item.type === "submenu"
          ? { type: "link", url: "/", label: "Link" }
          : { ...item, type: item.type === "button" ? "link" : item.type },
      );

    if (!children.length) {
      return {
        type: "link",
        url: asString(raw.url) || asString(raw.href) || "/",
        label,
      };
    }

    const next: Record<string, unknown> = {
      type: "submenu",
      label,
      children,
    };

    if (typeof raw.twoColumns === "boolean") next.twoColumns = raw.twoColumns;
    if (typeof raw.hideChevron === "boolean") {
      next.hideChevron = raw.hideChevron;
    }

    if (raw.scrolled && typeof raw.scrolled === "object") {
      next.scrolled = raw.scrolled;
    }

    if (raw.mobile && typeof raw.mobile === "object") {
      next.mobile = raw.mobile;
    }

    return next;
  }

  const safeType = type === "button" ? "button" : "link";
  const url =
    asString(raw.url) || asString(raw.href) || asString(raw.to) || "/";

  const next: Record<string, unknown> = { type: safeType, url, label };

  if (safeType === "button") {
    const variant = asString(raw.variant);
    next.variant =
      variant &&
      [
        "default",
        "primary",
        "secondary",
        "destructive",
        "outline",
        "ghost",
        "link",
        "link-underline",
        "link-dashed",
      ].includes(variant)
        ? variant
        : "primary";
  }

  if (safeType === "link") {
    const variant = asString(raw.variant);
    if (
      variant &&
      ["none", "default", "underline", "standalone", "dashed"].includes(variant)
    ) {
      next.variant = variant;
    }
  }

  if (typeof raw.showOnMobileHeader === "boolean") {
    next.showOnMobileHeader = raw.showOnMobileHeader;
  }

  if (raw.scrolled && typeof raw.scrolled === "object") {
    next.scrolled = raw.scrolled;
  }

  if (raw.mobile && typeof raw.mobile === "object") {
    next.mobile = raw.mobile;
  }

  return next;
}

function normalizeHeaderPayload(value: unknown): Record<string, unknown> {
  const root =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  const menuSource = Array.isArray(root.menu) ? root.menu : [];
  const menu = menuSource
    .map(normalizeHeaderMenuItem)
    .filter((item): item is Record<string, unknown> => Boolean(item));

  const positionRaw = asString(root.position).toLowerCase();
  const position = ["static", "sticky", "fixed"].includes(positionRaw)
    ? positionRaw
    : root.sticky === true
      ? "sticky"
      : "static";

  const logoSizeRaw = asString(root.logoSize).toLowerCase();
  const logoSize = (pageHeaderLogoSize as readonly string[]).includes(
    logoSizeRaw,
  )
    ? logoSizeRaw
    : undefined;

  const logoNameFontSizeRaw = asString(root.logoNameFontSize).toLowerCase();
  const logoNameFontSize = (
    pageHeaderLogoNameFontSize as readonly string[]
  ).includes(logoNameFontSizeRaw)
    ? logoNameFontSizeRaw
    : undefined;

  const normalized: Record<string, unknown> = {
    name: asString(root.name) || "Main header",
    menu:
      menu.length > 0
        ? menu
        : [
            { type: "link", url: "/", label: "Home" },
            { type: "link", url: "/services", label: "Services" },
            {
              type: "button",
              url: "/book",
              label: "Book Now",
              variant: "primary",
            },
          ],
    position,
    sticky: position === "sticky",
  };

  const backgroundColor = normalizeHeaderColor(root.backgroundColor);
  if (backgroundColor !== undefined) {
    normalized.backgroundColor = backgroundColor;
  }

  const textColor = normalizeHeaderColor(root.textColor);
  if (textColor !== undefined) normalized.textColor = textColor;

  if (typeof root.hideName === "boolean") normalized.hideName = root.hideName;
  if (typeof root.showLogo === "boolean") normalized.showLogo = root.showLogo;
  if (typeof root.backdropBlur === "boolean") {
    normalized.backdropBlur = root.backdropBlur;
  }

  if (typeof root.shadow === "boolean" || root.shadow === null) {
    normalized.shadow = root.shadow;
  }

  if (typeof root.fullWidth === "boolean") {
    normalized.fullWidth = root.fullWidth;
  }

  if (logoSize) normalized.logoSize = logoSize;
  if (logoNameFontSize) normalized.logoNameFontSize = logoNameFontSize;

  // Only keep logo when it looks like an existing asset id (do not invent).
  if (root.logo === null) {
    normalized.logo = null;
  }

  return normalized;
}

function formatZodIssues(issues: { path: PropertyKey[]; message: string }[]) {
  return issues
    .slice(0, 8)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
}

function normalizePlatformAgentId(agentId: string): string {
  const trimmed = agentId.trim();

  if (isPlatformAgentId(trimmed)) return trimmed;

  if (trimmed.startsWith("platform/")) {
    const alt = `platform:${trimmed.slice("platform/".length)}`;
    if (isPlatformAgentId(alt)) return alt;
  }

  const bare = `platform:${trimmed}`;
  if (isPlatformAgentId(bare)) return bare;

  return trimmed;
}

const loggerFactory = getLoggerFactory("AdminAPI/avo/specialist-agents");

const PLATFORM_AGENTS: AvoAgentListItem[] = [
  {
    id: "platform:site-look",
    label: "Inspect website design reference",
    description:
      "Inspect a public website or direct screenshot image URL, show screenshots, and return a reusable visual Look Brief. Use intent:screenshot for a direct image link when a site blocks inspection. Does not edit any document or global styling.",
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string" },
        intent: {
          type: "string",
          enum: ["look", "read", "own-page", "screenshot"],
        },
        pageId: { type: "string" },
        forceRefresh: { type: "boolean" },
        captureMode: {
          type: "string",
          enum: ["fullPage", "viewport", "section"],
          description:
            "Full page by default, visible viewport, or a named section",
        },
        sectionText: {
          type: "string",
          description:
            "Visible text in the section to capture when captureMode is section",
        },
      },
      required: [],
    },
  },
  {
    id: "platform:page",
    label: "Create or update website page",
    description: [
      "Design a full website page (landing, promo, service, etc.) and save it.",
      "Omit id to create. Pass id (from platform_searchPages) to edit an existing page in place.",
      "Returns an edit link after save.",
    ].join(" "),
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        brief: { type: "string" },
        id: {
          type: "string",
          description: "Existing page id to update. Omit to create.",
        },
        title: { type: "string" },
        slug: { type: "string" },
      },
      required: ["brief"],
    },
  },
  {
    id: "platform:footer",
    label: "Create or update page footer",
    description: [
      "Design a website footer and save it.",
      "Omit id to create. Pass id (from platform_listPageChrome) to edit an existing footer.",
      "Returns an edit link after save.",
    ].join(" "),
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        brief: { type: "string" },
        id: {
          type: "string",
          description: "Existing footer id to update. Omit to create.",
        },
        name: { type: "string" },
      },
      required: ["brief"],
    },
  },
  {
    id: "platform:header",
    label: "Create or update page header",
    description: [
      "Create or update a website page header (nav menu, logo, position, colors).",
      "Headers are form-based chrome, not block documents.",
      "Omit id to create. Pass id (from platform_listPageChrome / platform_getPageHeader) to update.",
      "On the header form, prefer avo_proposePageHeaderChange for form fill.",
      "Returns an edit link after save.",
    ].join(" "),
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        brief: { type: "string" },
        id: {
          type: "string",
          description: "Existing header id to update. Omit to create.",
        },
        name: { type: "string" },
      },
      required: ["brief"],
    },
  },
  {
    id: "platform:email",
    label: "Create or update email template",
    description: [
      "Design a full branded email (email-builder document with layout, typography, and design tokens).",
      "Omit id to create a template (default persist:true). Pass id to update an existing email template.",
      "For one-off customer sends (custom path of avo_proposeSendCommunication): set persist:false;",
      "returns data.subject + data.content without saving, then put those into the propose payload.",
    ].join(" "),
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        brief: { type: "string" },
        id: {
          type: "string",
          description: "Existing email template id to update. Omit to create.",
        },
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
    label: "Create or update text message template",
    description: [
      "Write and save an SMS / text-message template (Mustache).",
      "Omit id to create. Pass id to update an existing text-message template.",
      "Returns an edit link after save.",
    ].join(" "),
    source: "platform",
    inputSchema: {
      type: "object",
      properties: {
        brief: { type: "string" },
        id: {
          type: "string",
          description:
            "Existing text-message template id to update. Omit to create.",
        },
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

async function runPlatformHeaderAgent(input: {
  brief: string;
  hints: Record<string, unknown>;
  services: IServicesContainer;
  actor: EventSource;
  signal?: AbortSignal;
  onEvent?: (event: string, data: unknown) => void;
}): Promise<AvoAgentRunResult> {
  const logger = loggerFactory("runPlatformHeaderAgent");
  const { brief, hints, services, actor, signal, onEvent } = input;
  const hintedName = asString(hints.name);
  const existingId = asString(hints.id);

  onEvent?.(AVO_SSE_PROGRESS, {
    phase: "agent",
    stepPhase: "start",
    label: existingId ? "Editing header…" : "Designing header…",
  });

  try {
    let existingFields: Record<string, unknown> | null = null;

    if (existingId) {
      const existing = await services.pagesService.getPageHeader(existingId);

      if (!existing) {
        return {
          status: "error",
          message: `Page header not found: ${existingId}`,
        };
      }

      existingFields = {
        name: existing.name,
        menu: existing.menu,
        position: existing.position,
        backgroundColor: existing.backgroundColor,
        textColor: existing.textColor,
        hideName: existing.hideName,
        showLogo: existing.showLogo,
        logo: existing.logo,
        logoSize: existing.logoSize,
        logoNameFontSize: existing.logoNameFontSize,
        logoNameFontWeight: existing.logoNameFontWeight,
        customLogoText: existing.customLogoText,
        sticky: existing.sticky,
        backdropBlur: existing.backdropBlur,
        shadow: existing.shadow,
        fullWidth: existing.fullWidth,
        scrolled: existing.scrolled,
        mobile: existing.mobile,
      };
    }

    const brand = await services.configurationService.getConfiguration("brand");
    const brandName =
      typeof brand?.title === "string" ? brand.title.trim() : "";

    const resolved = resolveModelForTask("copywriting");
    const provider = getAIProvider(resolved.provider);

    const system = [
      existingId
        ? "You update website page header configuration for a booking business CMS."
        : "You create website page header configuration for a booking business CMS.",
      "Return ONLY a JSON object (no markdown fences, no commentary).",
      "Required fields: name (string 2-256), menu (array).",
      'Menu item shape: { "type":"link"|"button"|"submenu", "url":"/path", "label":"Label" }.',
      'For CTAs use type "button" with variant "primary". Submenus need children[].',
      "Use site-relative urls like /, /services, /about, /contact, /book.",
      "Optional: position static|sticky|fixed, showLogo, hideName, sticky,",
      `backdropBlur, shadow, fullWidth, logoSize ${pageHeaderLogoSize.join("|")},`,
      `logoNameFontSize ${pageHeaderLogoNameFontSize.join("|")},`,
      "scrolled and mobile style objects, per-item scrolled/mobile overrides.",
      "Colors MUST use themeColorPresets / HSL / transparent / currentColor:",
      themeColorPresets.join(", "),
      'Also allowed: HSL like "220 20% 96%", "transparent", "currentColor".',
      `Short token names (${colors.join(", ")}) are accepted only as aliases and will be mapped to presets.`,
      "Never use hex (#fff) or rgb().",
      "Do not set logo unless you have a real asset id.",
      existingId
        ? "Preserve fields the brief does not ask to change. Return a complete header object."
        : "Keep menus to 3-6 items.",
      "Example:",
      JSON.stringify({
        name: "Main header",
        position: "sticky",
        backgroundColor: themeColorPresetFor("background"),
        textColor: themeColorPresetFor("foreground"),
        showLogo: true,
        menu: [
          { type: "link", url: "/", label: "Home" },
          { type: "link", url: "/services", label: "Services" },
          {
            type: "button",
            url: "/book",
            label: "Book Now",
            variant: "primary",
          },
        ],
      }),
      brandName ? `Business brand name: ${brandName}.` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const buildUserPrompt = (repair?: string) =>
      [
        `Brief: ${brief}`,
        hintedName ? `Preferred header name: ${hintedName}` : "",
        existingFields
          ? `Current header JSON:\n${JSON.stringify(existingFields)}`
          : "",
        repair
          ? `Previous JSON failed validation: ${repair}. Return corrected JSON only.`
          : existingId
            ? "Return the full updated header JSON object now."
            : "Produce a complete header JSON object now.",
      ]
        .filter(Boolean)
        .join("\n");

    let headerData: PageHeaderUpdateModel | null = null;
    let lastIssues = "";

    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await provider.generate({
        task: "copywriting",
        model: resolved.model,
        temperature: resolved.temperature,
        maxOutputTokens: resolved.maxOutputTokens ?? 2048,
        abortSignal: signal,
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: buildUserPrompt(attempt === 0 ? undefined : lastIssues),
          },
        ],
      });

      const parsed = parseJsonObject(result.text || "");
      const normalized = normalizeHeaderPayload(
        existingFields
          ? { ...existingFields, ...(parsed as Record<string, unknown>) }
          : parsed,
      );

      const validated = pageHeaderSchema.safeParse(normalized);

      if (validated.success) {
        headerData = validated.data;
        break;
      }

      lastIssues = formatZodIssues(validated.error.issues);
      logger.warn(
        { attempt, issues: validated.error.issues },
        "Header agent produced invalid schema",
      );
    }

    if (!headerData) {
      return {
        status: "error",
        message: `Header agent did not produce a valid page header (${lastIssues || "schema mismatch"})`,
      };
    }

    const header: PageHeaderUpdateModel = {
      ...headerData,
      name:
        hintedName ||
        headerData.name ||
        (brandName ? `${brandName} header` : "Main header"),
    };

    onEvent?.(AVO_SSE_PROGRESS, {
      phase: "agent",
      stepPhase: "start",
      label: "Saving…",
    });

    const unique = await services.pagesService.checkUniquePageHeaderName(
      header.name,
      existingId || undefined,
    );

    if (!unique) {
      header.name = `${header.name}-${randomUUID().slice(0, 6)}`;
    }

    if (existingId) {
      await services.pagesService.updatePageHeader(existingId, header, actor);

      onEvent?.(AVO_SSE_PROGRESS, {
        phase: "agent",
        stepPhase: "done",
        label: "Header updated",
      });

      return {
        status: "completed",
        id: existingId,
        title: header.name,
        editHref: `/dashboard/pages/headers/${existingId}`,
        summary: `Updated page header “${header.name}”.`,
      };
    }

    const created = await services.pagesService.createPageHeader(header, actor);

    onEvent?.(AVO_SSE_PROGRESS, {
      phase: "agent",
      stepPhase: "done",
      label: "Header created",
    });

    return {
      status: "completed",
      id: created._id,
      title: created.name,
      editHref: `/dashboard/pages/headers/${created._id}`,
      summary: `Created page header “${created.name}”.`,
    };
  } catch (error) {
    logger.error({ err: error }, "Failed to run header agent");

    return {
      status: "error",
      message:
        error instanceof Error ? error.message : "Failed to save page header",
    };
  }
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
            additionalBlocks: getAppBlockCatalog(connectedApps, kind),
          });

  const existingId = asString(hints.id);
  const hintedTitle = asString(hints.title);
  const hintedName = asString(hints.name);
  const hintedSlug = asString(hints.slug);

  let document =
    kind === "text-message"
      ? structuredClone(TEXT_MESSAGE_AI_SENTINEL_DOCUMENT)
      : kind === "email"
        ? emptyEmailDocument()
        : emptyPageDocument();

  let initialSettings: BuilderDocumentSettings | undefined =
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

  if (existingId) {
    if (kind === "page") {
      const existing = await services.pagesService.getPage(existingId);

      if (!existing) {
        return { status: "error", message: `Page not found: ${existingId}` };
      }

      document =
        existing.content && typeof existing.content === "object"
          ? (structuredClone(existing.content) as typeof document)
          : emptyPageDocument();

      initialSettings = {
        title: existing.title,
        slug: existing.slug,
        description: existing.description,
        keywords: existing.keywords,
        published: existing.published,
        ...(existing.headerId ? { headerId: existing.headerId } : {}),
        ...(existing.footerId ? { footerId: existing.footerId } : {}),
        ...(typeof existing.fullWidth === "boolean"
          ? { fullWidth: existing.fullWidth }
          : {}),
        ...(existing.language ? { language: existing.language } : {}),
        ...(existing.tags ? { tags: existing.tags } : {}),
        ...(hintedTitle ? { title: hintedTitle } : {}),
        ...(hintedSlug ? { slug: hintedSlug } : {}),
      };
    } else if (kind === "footer") {
      const existing = await services.pagesService.getPageFooter(existingId);

      if (!existing) {
        return { status: "error", message: `Footer not found: ${existingId}` };
      }

      document =
        existing.content && typeof existing.content === "object"
          ? (structuredClone(existing.content) as typeof document)
          : emptyPageDocument();

      initialSettings = {
        name: hintedName || hintedTitle || existing.name,
      };
    } else {
      const existing = await services.templatesService.getTemplate(existingId);

      if (!existing) {
        return {
          status: "error",
          message: `Template not found: ${existingId}`,
        };
      }

      const expectedType = kind === "email" ? "email" : "text-message";

      if (existing.type !== expectedType) {
        return {
          status: "error",
          message: `Template ${existingId} is type ${existing.type}, expected ${expectedType}`,
        };
      }

      if (existing.type === "email") {
        document =
          existing.value && typeof existing.value === "object"
            ? (structuredClone(existing.value) as typeof document)
            : emptyEmailDocument();

        initialSettings = {
          name: hintedName || hintedTitle || existing.name,
          subject: existing.subject,
        };
      } else {
        document = structuredClone(TEXT_MESSAGE_AI_SENTINEL_DOCUMENT);
        initialSettings = {
          name: hintedName || hintedTitle || existing.name,
          value:
            typeof existing.value === "string" ? existing.value : undefined,
        };
      }
    }
  }

  const documentRevision = computeDocumentRevision(document);
  const actionId = existingId ? "edit" : "create";

  onEvent?.(AVO_SSE_PROGRESS, {
    phase: "agent",
    stepPhase: "start",
    label:
      kind === "page"
        ? existingId
          ? "Editing page…"
          : "Designing page…"
        : kind === "footer"
          ? existingId
            ? "Editing footer…"
            : "Designing footer…"
          : kind === "email"
            ? existingId
              ? "Editing email…"
              : "Designing email…"
            : existingId
              ? "Editing text template…"
              : "Writing text template…",
  });

  const systemPrompt =
    kind === "text-message"
      ? buildTextMessageSystemPrompt(language)
      : kind === "email"
        ? [
            buildEmailSystemPrompt(language),
            hints.reusableCustomerMessage === true
              ? `This customer message must also be reusable as a template. Use the verified placeholder paths in the brief, including {{customer.name}} in the body; never hardcode customer-specific details. A concise, simple email layout is appropriate. Do not invent a URL or add an unrelated button. ${typeof hints.bindingLinkRoot === "string" ? `Use {{${hints.bindingLinkRoot}}} as the button URL and conditionally hide it when unavailable.` : "A verified link can be added after it is created."} Create the email body with proposeDocumentOperations and set its name and subject with proposeDocumentSettings.`
              : "",
          ]
            .filter(Boolean)
            .join("\n")
        : buildPageSystemPrompt(
            kind === "footer" ? "footer" : "page",
            language,
          );

  const templateArgs =
    kind === "email" || kind === "text-message"
      ? await buildDemoTemplateArguments(services).catch((error) => {
          logger.warn(
            { err: error, kind },
            "Could not load template arguments for builder agent",
          );

          return undefined;
        })
      : undefined;

  if (templateArgs && hints.giftCardMessage === true) {
    templateArgs.giftCard = {
      code: "GIFT-EXAMPLE",
      amount: 100,
      amountFormatted: "$100.00",
      amountLeft: 50,
      amountLeftFormatted: "$50.00",
      createdAt: { date: "January 1, 2026" },
      expiresAt: { date: "December 31, 2026" },
    };
  }

  if (
    templateArgs &&
    hints.templateResourceExamples &&
    typeof hints.templateResourceExamples === "object" &&
    !Array.isArray(hints.templateResourceExamples)
  ) {
    for (const [key, value] of Object.entries(hints.templateResourceExamples)) {
      if (
        /^[A-Za-z_][A-Za-z0-9_]*$/.test(key) &&
        !["__proto__", "constructor", "prototype"].includes(key) &&
        !Object.hasOwn(templateArgs, key)
      ) {
        templateArgs[key] = value;
      }
    }
  }

  const response = await runBuilderAIOrchestrator(
    {
      builder: kind,
      document: document as never,
      documentRevision,
      documentId: existingId || undefined,
      selection: {
        builder: kind,
        documentRevision,
        selectionType: "document",
        selectedBlockIds: [],
        selectedBlockTypes: [],
      },
      message: brief,
      actionId,
      args: templateArgs,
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
                needsFix: (gateInput) =>
                  emailNeedsQualityFix({
                    ...gateInput,
                    directCustomerMessage: hints.directCustomerMessage === true,
                    requireCustomerPlaceholder:
                      hints.reusableCustomerMessage === true,
                    requireGiftCardDetails: hints.giftCardMessage === true,
                  }),
                blocksProposal: (gateInput) =>
                  emailHasBlockingQualityIssue({
                    ...gateInput,
                    directCustomerMessage: hints.directCustomerMessage === true,
                    requireCustomerPlaceholder:
                      hints.reusableCustomerMessage === true,
                    requireGiftCardDetails: hints.giftCardMessage === true,
                  }),
                getIssue: (gateInput) =>
                  emailQualityIssue({
                    ...gateInput,
                    directCustomerMessage: hints.directCustomerMessage === true,
                    requireCustomerPlaceholder:
                      hints.reusableCustomerMessage === true,
                    requireGiftCardDetails: hints.giftCardMessage === true,
                  }),
                getDiagnostics: (gateInput) =>
                  emailQualityDiagnostics({
                    ...gateInput,
                    directCustomerMessage: hints.directCustomerMessage === true,
                    requireCustomerPlaceholder:
                      hints.reusableCustomerMessage === true,
                    requireGiftCardDetails: hints.giftCardMessage === true,
                  }),
                nudge:
                  hints.reusableCustomerMessage === true
                    ? `Create the customer email body with proposeDocumentOperations, include {{customer.name}}, and set its name and subject with proposeDocumentSettings. ${hints.giftCardMessage === true ? "Include {{giftCard.code}} and {{giftCard.amountLeftFormatted}}." : ""} Use Heading only for titles and Text blocks for greetings and body paragraphs. Use supported placeholders for personal details; do not invent a payment URL. A simple readable layout is sufficient.`
                    : EMAIL_QUALITY_NUDGE,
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

  if (response.status === "failed") {
    logger.warn(
      {
        kind,
        existingId,
        text: response.text,
        validationIssues: response.validationIssues?.slice(0, 12),
        hasProposal: Boolean(response.proposal),
        hasSettings: Boolean(response.settingsProposal),
      },
      "Builder agent failed",
    );

    return {
      status: "error",
      message:
        response.text ||
        "Builder agent could not produce valid document changes.",
    };
  }

  const settings = {
    ...initialSettings,
    ...response.settingsProposal?.settings,
  };

  const shouldPersist =
    hints.prepareOnly !== true &&
    (kind === "email" ? hints.persist !== false : true);

  if (hints.prepareOnly === true) {
    const content = response.proposal?.operations?.length
      ? materializeDocument(document, response.proposal.operations as never)
      : document;

    return {
      status: "completed",
      title: asString(settings.title) || hintedTitle || hintedName,
      summary: response.text,
      data: { content, settings: { ...settings, published: false }, kind },
    };
  }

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

      if (existingId) {
        await services.templatesService.updateTemplate(
          existingId,
          template,
          actor,
        );

        return {
          status: "completed",
          id: existingId,
          title: name,
          editHref: `/dashboard/templates/${existingId}`,
          summary: response.settingsProposal?.summary || response.text,
        };
      }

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

      if (existingId) {
        await services.templatesService.updateTemplate(
          existingId,
          template,
          actor,
        );

        return {
          status: "completed",
          id: existingId,
          title: name,
          editHref: `/dashboard/templates/${existingId}`,
          summary,
          data: {
            subject,
            content,
            persist: true,
          },
        };
      }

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

      if (existingId) {
        await services.pagesService.updatePageFooter(existingId, footer, actor);

        return {
          status: "completed",
          id: existingId,
          title: name,
          editHref: `/dashboard/pages/footers/${existingId}`,
          summary: response.proposal?.summary || response.text,
        };
      }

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

    const unique = await services.pagesService.checkUniqueSlug(
      page.slug,
      existingId || undefined,
    );

    if (!unique) {
      page.slug = `${page.slug}-${randomUUID().slice(0, 6)}`;
    }

    if (existingId) {
      await services.pagesService.updatePage(existingId, page, actor);

      const publicHref = await resolveCustomerPageUrl(
        services,
        page.slug,
        page.published,
      );

      return {
        status: "completed",
        id: existingId,
        title: page.title,
        editHref: `/dashboard/pages/${existingId}`,
        summary: pageChatSummary({
          title: page.title,
          created: false,
          published: page.published,
          publicHref,
        }),
        data: {
          slug: page.slug,
          ...(publicHref ? { publicHref } : {}),
        },
      };
    }

    const created = await services.pagesService.createPage(page, actor);
    const publicHref = await resolveCustomerPageUrl(
      services,
      created.slug,
      created.published,
    );

    return {
      status: "completed",
      id: created._id,
      title: created.title,
      editHref: `/dashboard/pages/${created._id}`,
      summary: pageChatSummary({
        title: created.title,
        created: true,
        published: created.published,
        publicHref,
      }),
      data: {
        slug: created.slug,
        ...(publicHref ? { publicHref } : {}),
      },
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

async function canUseAppAgent(
  services: IServicesContainer,
  user: SessionUser,
  appData: { _id: unknown; name: string; memberId: string },
  agent: AIAgentDescriptor,
  ownerMemberIds: ReadonlySet<string>,
): Promise<boolean> {
  const target = resolveConnectedAppTarget(services, appData.name);
  if (!canAccessAppAiInstance(user, appData, target, ownerMemberIds)) {
    return false;
  }

  const auth = resolveAppAiCapabilityAuth(target, agent.auth);
  if (
    auth.requiredPermission &&
    !meetsRequiredPermission(user, auth.requiredPermission)
  ) {
    return false;
  }

  if (
    auth.subscriptionFeature &&
    !canUseFeature(
      user.subscriptionPlanTier,
      auth.subscriptionFeature as Parameters<typeof canUseFeature>[1],
    )
  ) {
    return false;
  }

  return true;
}

async function listAppAgents(
  services: IServicesContainer,
  user: SessionUser,
): Promise<AvoAgentListItem[]> {
  const agents: AvoAgentListItem[] = [];
  const ownerMemberIds = await loadOwnerMemberIds(services);

  await services.connectedAppsService.invokeAppsByScope<IAIAgentProvider, void>(
    "ai-agent-provider",
    async (appData, service) => {
      if (typeof service.listAgents !== "function") return;

      const listed = await service.listAgents(appData);

      for (const agent of listed) {
        if (
          !(await canUseAppAgent(
            services,
            user,
            appData,
            agent,
            ownerMemberIds,
          ))
        ) {
          continue;
        }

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
  const ownerMemberIds = await loadOwnerMemberIds(input.services);

  await input.services.connectedAppsService.invokeAppsByScope<
    IAIAgentProvider,
    void
  >(
    "ai-agent-provider",
    async (appData, service) => {
      if (String(appData._id) !== parsed.appId) return;
      if (typeof service.runAgent !== "function") return;
      if (typeof service.listAgents !== "function") return;

      const listed = await service.listAgents(appData);
      const agent = listed.find((entry) => entry.id === parsed.localAgentId);
      if (
        !agent ||
        !(await canUseAppAgent(
          input.services,
          input.user,
          appData,
          agent,
          ownerMemberIds,
        ))
      ) {
        result = { status: "error", message: "Forbidden" };
        return;
      }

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
  requestId?: string;
  services: IServicesContainer;
  user: SessionUser;
  actor: EventSource;
  organizationId: string;
  preparationOnly?: boolean;
  runSiteLook?: (input: {
    requestId?: string;
    services: IServicesContainer;
    url: string;
    pageId?: string;
    intent?: string;
    signal?: AbortSignal;
    language?: string;
    onEvent?: (event: string, data: unknown) => void;
    forceRefresh?: boolean;
    captureMode?: "fullPage" | "viewport" | "section";
    sectionText?: string;
  }) => Promise<AvoAgentRunResult>;
}): AvoAgentToolDeps {
  const { services, user, actor, organizationId } = input;

  return {
    async listAgents() {
      const logger = getLoggerFactory(
        "AdminAPI/avo/specialist-agents",
        organizationId,
      )("listAgents");

      const appAgents = await listAppAgents(services, user);

      logger.debug(
        {
          platformCount: PLATFORM_AGENTS.length,
          appCount: appAgents.length,
        },
        "Avo specialists discovered",
      );

      return [...PLATFORM_AGENTS, ...appAgents];
    },

    async runAgent(runInput: AvoAgentRunInput): Promise<AvoAgentRunResult> {
      const logger = getLoggerFactory(
        "AdminAPI/avo/specialist-agents",
        organizationId,
      )("runAgent");

      logger.debug(
        {
          agentId: runInput.agentId,
          hasBrief: Boolean(runInput.brief),
          inputKeys: Object.keys(runInput.input ?? {}),
          aborted: runInput.signal?.aborted,
        },
        "Avo specialist started",
      );

      const extra = { ...(runInput.input ?? {}) };
      if (input.preparationOnly) {
        extra.prepareOnly = true;
        extra.persist = false;
      }

      const brief =
        runInput.brief?.trim() ||
        asString(extra.brief) ||
        asString(extra.description) ||
        asString(extra.prompt) ||
        asString(extra.request) ||
        "";

      const language = runInput.language ?? "en";
      const agentId = normalizePlatformAgentId(runInput.agentId);
      if (extra.prepareOnly === true) {
        if (isPlatformAgentId(agentId)) {
          if (
            ![
              "platform:page",
              "platform:email",
              "platform:text-message",
              "platform:site-look",
            ].includes(agentId)
          ) {
            return {
              status: "error",
              message:
                "This builder does not support private preparation. Review changes in its editor.",
            };
          }

          if (
            agentId === "platform:page" &&
            !hasPermission(user, "page", "update")
          ) {
            return { status: "error", message: "Forbidden" };
          }
        } else {
          const parsed = parseAppAgentId(agentId);
          if (!parsed) return { status: "error", message: "Invalid app agent" };

          const app = await assertCanAccessConnectedApp(
            services,
            parsed.appId,
            user,
          );

          const providers = await services.connectedAppsService.getAppsByScope(
            "avo-insight-material-provider",
          );

          if (
            !meetsMinimumPlanTier(
              user.subscriptionPlanTier,
              getMinimumPlanTierForApp(
                services.connectedAppsService.getAppMetadata(app.name),
              ),
            ) ||
            app.status !== "connected" ||
            !providers.some((provider) => provider._id === app._id)
          ) {
            return {
              status: "error",
              message: "This app is unavailable for private preparation",
            };
          }

          const { service: provider } =
            await services.connectedAppsService.getAppService<IAvoInsightMaterialProvider>(
              app._id,
            );

          if (
            !provider
              .getInsightMaterialAssets(app)
              .some(
                (material) =>
                  material.permissions.every((permission) =>
                    meetsRequiredPermission(user, permission),
                  ) &&
                  (!material.feature ||
                    canUseFeature(user.subscriptionPlanTier, material.feature)),
              )
          ) {
            return { status: "error", message: "Forbidden" };
          }
        }
      }

      if (isPlatformAgentId(agentId)) {
        if (agentId === "platform:site-look") {
          const url =
            asString(extra.url) ||
            brief.match(/https?:\/\/[^\s)]+/i)?.[0] ||
            "";

          if (!input.runSiteLook) {
            return {
              status: "error",
              message: "Site inspection is unavailable in this context",
            };
          }

          return input.runSiteLook({
            requestId: input.requestId,
            services,
            url,
            pageId: asString(extra.pageId),
            intent: asString(extra.intent),
            signal: runInput.signal,
            language,
            onEvent: runInput.onEvent,
            forceRefresh: extra.forceRefresh === true,
            captureMode:
              extra.captureMode === "viewport" ||
              extra.captureMode === "section"
                ? extra.captureMode
                : "fullPage",
            sectionText: asString(extra.sectionText),
          });
        }

        if (!brief) {
          return {
            status: "error",
            message:
              "brief is required for platform create agents. Pass brief at the top level of avo_runAgent.",
          };
        }

        if (agentId === "platform:header") {
          return runPlatformHeaderAgent({
            brief,
            hints: extra,
            services,
            actor,
            signal: runInput.signal,
            onEvent: runInput.onEvent,
          });
        }

        const kind = agentId.replace(/^platform:/, "") as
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
        agentId,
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
