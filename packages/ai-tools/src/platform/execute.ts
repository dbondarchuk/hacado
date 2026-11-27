import {
  loadBusinessContext,
  selectBusinessSlice,
  type BusinessContextNeed,
  type BusinessContextSlice,
} from "@hacado/ai-core";
import { getLoggerFactory } from "@hacado/logger";
import type { AppointmentOption } from "@hacado/types/booking";
import type { CommunicationChannel } from "@hacado/types/communication";
import type { IServicesContainer } from "@hacado/types/services";
import type { StockMediaProviderFilter } from "@hacado/types/stock-media";
import type { SessionUser } from "@hacado/types/users";
import { getWebsiteUrl } from "@hacado/utils/website";
import { executeAskUser } from "../ask-user";
import { searchDocs } from "./docs-index";

function isAbsoluteHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** Prefer an absolute logo URL for AI consumers that place images on canvases. */
async function withAbsoluteLogoUrl(
  services: IServicesContainer,
  slice: BusinessContextSlice,
): Promise<BusinessContextSlice> {
  const logoAsset =
    typeof slice.logoAsset === "string" ? slice.logoAsset.trim() : "";

  if (!logoAsset) return slice;

  if (isAbsoluteHttpUrl(logoAsset)) {
    return { ...slice, logoUrl: logoAsset };
  }

  try {
    const organization = await services.organizationService.getOrganization();
    if (!organization?.slug) return slice;

    const websiteUrl = getWebsiteUrl(organization).replace(/\/$/, "");
    const path = logoAsset.startsWith("/")
      ? logoAsset
      : logoAsset.startsWith("assets/") || logoAsset.startsWith("files/")
        ? `/${logoAsset}`
        : `/assets/${logoAsset.replace(/^\/+/, "")}`;

    return { ...slice, logoUrl: `${websiteUrl}${path}` };
  } catch {
    return slice;
  }
}

function pageHref(slug: string): string {
  if (!slug || slug === "home") return "/";

  return `/${slug}`.replace(/\/{2,}/g, "/");
}

function buildCatalogSummary(business: BusinessContextSlice | undefined) {
  if (!business) {
    return {
      members: 0,
      services: 0,
      addons: 0,
      packages: 0,
    };
  }

  const names = (items: Array<{ name: string }> | undefined, limit = 12) =>
    (items ?? []).slice(0, limit).map((item) => item.name);

  return {
    members: business.members?.length ?? 0,
    services: business.services?.length ?? 0,
    addons: business.addons?.length ?? 0,
    packages: business.packages?.length ?? 0,
    memberNames: names(business.members),
    serviceNames: names(business.services),
    addonNames: names(business.addons),
    packageNames: names(business.packages),
  };
}

function catalogDurationMinutes(option: AppointmentOption | null): number {
  if (!option) return 0;

  if (option.durationType === "fixed" && typeof option.duration === "number") {
    return Math.floor(option.duration);
  }

  if (
    option.durationType === "flexible" &&
    typeof option.durationMin === "number"
  ) {
    return Math.floor(option.durationMin);
  }

  return 0;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.filter((item): item is string => typeof item === "string");
}

async function executePlatformToolInner(
  name: string,
  args: Record<string, unknown>,
  services: IServicesContainer,
): Promise<unknown> {
  switch (name) {
    case "platform_getBusinessProfile": {
      const needs = Array.isArray(args.needs)
        ? (args.needs as BusinessContextNeed[])
        : (["profile", "branding"] satisfies BusinessContextNeed[]);

      const raw = await loadBusinessContext(services);
      const wantsSummary = needs.includes("summary");
      const sliceNeeds = needs.filter(
        (need): need is Exclude<BusinessContextNeed, "summary"> =>
          need !== "summary",
      );

      const sliceNeedsResolved: BusinessContextNeed[] = sliceNeeds.length
        ? sliceNeeds
        : wantsSummary
          ? ["members", "services", "addons", "packages", "profile"]
          : ["profile", "branding"];

      let slice = selectBusinessSlice(raw, sliceNeedsResolved);

      if (sliceNeedsResolved.includes("branding")) {
        slice = await withAbsoluteLogoUrl(services, slice);
      }

      if (!wantsSummary) return slice;

      const forSummary = selectBusinessSlice(raw, [
        "members",
        "services",
        "addons",
        "packages",
        "profile",
      ]);

      return {
        ...slice,
        catalogSummary: buildCatalogSummary(forSummary),
      };
    }

    case "platform_getCatalog": {
      const include = asStringArray(args.include);
      const wants =
        include.length > 0
          ? include
          : (["services", "addons", "packages"] as const);

      const needs = wants.filter(
        (item): item is "services" | "addons" | "packages" =>
          item === "services" || item === "addons" || item === "packages",
      );

      const raw = await loadBusinessContext(services);
      return selectBusinessSlice(raw, needs.length ? needs : ["services"]);
    }

    case "platform_searchPages": {
      const limit = Math.min(
        40,
        Math.max(1, Math.floor(Number(args.limit) || 20)),
      );

      const publishedOnly = args.publishedOnly !== false;
      const query = typeof args.query === "string" ? args.query.trim() : "";

      const result = await services.pagesService.getPages({
        search: query || undefined,
        limit,
        offset: 0,
        publishStatus: publishedOnly ? [true] : undefined,
      });

      const items = result.items.map((page) => ({
        id: String(page._id),
        title: page.title,
        slug: page.slug,
        href: pageHref(page.slug),
        published: Boolean(page.published),
      }));

      return {
        available: true,
        items,
        hint: items.length
          ? "Use item.href for internal links. Prefer /book for booking CTAs when a book page exists."
          : "No matching pages. Prefer /book for booking CTAs; do not invent slugs.",
      };
    }

    case "platform_searchCustomers": {
      const limit = Math.min(
        40,
        Math.max(1, Math.floor(Number(args.limit) || 20)),
      );

      const query = typeof args.query === "string" ? args.query.trim() : "";

      const result = await services.customersService.getCustomers({
        search: query || undefined,
        limit,
        offset: 0,
      });

      return {
        available: true,
        items: result.items.map((customer) => ({
          id: String(customer._id),
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
        })),
        total: result.total,
      };
    }

    case "platform_searchDiscounts": {
      const limit = Math.min(
        40,
        Math.max(1, Math.floor(Number(args.limit) || 20)),
      );

      const query = typeof args.query === "string" ? args.query.trim() : "";
      const code = typeof args.code === "string" ? args.code.trim() : "";
      const enabledOnly = args.enabledOnly === true;

      const mapDiscount = (discount: {
        _id: string;
        name: string;
        codes: string[];
        type: string;
        value: number;
        enabled: boolean;
        startDate?: Date;
        endDate?: Date;
      }) => ({
        id: String(discount._id),
        name: discount.name,
        codes: discount.codes,
        type: discount.type,
        value: discount.value,
        enabled: discount.enabled,
        startDate: discount.startDate
          ? new Date(discount.startDate).toISOString()
          : undefined,
        endDate: discount.endDate
          ? new Date(discount.endDate).toISOString()
          : undefined,
      });

      if (code) {
        const variants = Array.from(
          new Set([code, code.toUpperCase(), code.toLowerCase()]),
        );

        for (const variant of variants) {
          const byCode =
            await services.catalogService.getDiscountByCode(variant);

          if (byCode) {
            if (enabledOnly && !byCode.enabled) {
              break;
            }

            return {
              available: true,
              items: [mapDiscount(byCode)],
              total: 1,
            };
          }
        }
      }

      const search = query || code || undefined;
      const result = await services.catalogService.getDiscounts({
        search,
        limit,
        offset: 0,
        ...(enabledOnly ? { enabled: [true] } : {}),
      });

      const items = result.items.map(mapDiscount);
      const codeLower = code.toLowerCase();

      if (codeLower) {
        items.sort((a, b) => {
          const aExact = a.codes.some((c) => c.toLowerCase() === codeLower)
            ? 0
            : 1;

          const bExact = b.codes.some((c) => c.toLowerCase() === codeLower)
            ? 0
            : 1;

          return aExact - bExact;
        });
      }

      return {
        available: true,
        items,
        total: result.total,
      };
    }

    case "platform_getTeamMembers": {
      const members = await services.teamService.getActiveMembers();
      return {
        available: true,
        items: members.map((member) => ({
          id: String(member._id),
          name: member.name,
          jobTitle: member.jobTitle ?? undefined,
          email: member.email,
        })),
      };
    }

    case "platform_getScheduleOverview": {
      const memberId =
        typeof args.memberId === "string" ? args.memberId.trim() : "";

      const startRaw = typeof args.start === "string" ? args.start : "";
      const endRaw = typeof args.end === "string" ? args.end : "";
      const start = new Date(startRaw);
      const end = new Date(endRaw);

      if (
        !memberId ||
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime())
      ) {
        return {
          available: false,
          error: "memberId, start, and end (ISO dates) are required",
        };
      }

      const schedule = await services.scheduleService.getSchedule(
        start,
        end,
        memberId,
      );

      return {
        available: true,
        memberId,
        start: start.toISOString(),
        end: end.toISOString(),
        schedule,
      };
    }

    case "platform_searchAppointments": {
      const limit = Math.min(
        40,
        Math.max(1, Math.floor(Number(args.limit) || 20)),
      );

      const query = typeof args.query === "string" ? args.query.trim() : "";

      const memberId =
        typeof args.memberId === "string" ? args.memberId.trim() : undefined;

      const result = await services.bookingService.getAppointments({
        search: query || undefined,
        limit,
        offset: 0,
        memberId: memberId || undefined,
      });

      return {
        available: true,
        items: result.items.map((appointment: any) => ({
          id: String(appointment._id),
          status: appointment.status,
          dateTime: appointment.dateTime,
          customerName: appointment.customerName ?? appointment.customer?.name,
          serviceName: appointment.serviceName ?? appointment.service?.name,
          memberId: appointment.memberId,
        })),
        total: result.total,
      };
    }

    case "platform_searchTemplates": {
      const limit = Math.min(
        40,
        Math.max(1, Math.floor(Number(args.limit) || 20)),
      );

      const query = typeof args.query === "string" ? args.query.trim() : "";

      const type = Array.isArray(args.type)
        ? (args.type as CommunicationChannel[])
        : undefined;

      const result = await services.templatesService.getTemplates({
        search: query || undefined,
        limit,
        offset: 0,
        type,
      });

      return {
        available: true,
        items: result.items.map((template) => ({
          id: String(template._id),
          name: template.name,
          type: template.type,
        })),
        total: result.total,
      };
    }

    case "platform_getTemplate": {
      const id = typeof args.id === "string" ? args.id.trim() : "";

      if (!id) {
        return { available: false, error: "id is required" };
      }

      const template = await services.templatesService.getTemplate(id);

      if (!template) {
        return { available: false, error: "Template not found" };
      }

      return {
        available: true,
        id: String(template._id),
        name: template.name,
        type: template.type,
        subject: template.type === "email" ? template.subject : undefined,
        value: template.value,
      };
    }

    case "platform_listConnectedApps": {
      const scope =
        typeof args.scope === "string" && args.scope.trim()
          ? args.scope.trim()
          : undefined;

      const apps = (
        scope
          ? await services.connectedAppsService.getAppsByScope(scope as any)
          : await services.connectedAppsService.getApps()
      ).map((app) => ({
        appId: String(app._id),
        appName: app.name,
      }));

      return {
        apps,
        scope: scope ?? null,
        hint: apps.length
          ? scope
            ? `Connected apps declaring scope "${scope}". For UI blocks, use schema defaultMetadata with the matching appId.`
            : "All connected apps. Optional scope filters (e.g. ui-components). For UI blocks, use schema defaultMetadata with the matching appId."
          : scope
            ? `No connected apps for scope "${scope}".`
            : "No connected apps.",
      };
    }

    case "platform_listPageChrome": {
      const [headers, footers] = await Promise.all([
        services.pagesService.getPageHeaders({ limit: 40, offset: 0 }),
        services.pagesService.getPageFooters({ limit: 40, offset: 0 }),
      ]);

      return {
        availableHeaders: headers.items.map((item) => ({
          id: String(item._id),
          name: item.name,
          usedCount: item.usedCount,
        })),
        availableFooters: footers.items.map((item) => ({
          id: String(item._id),
          name: item.name,
          usedCount: item.usedCount,
        })),
        hint: "Pick headerId/footerId from these lists in proposeDocumentSettings when choosing page chrome.",
      };
    }

    case "platform_searchStockImages": {
      const query = typeof args.query === "string" ? args.query : "";
      const count = typeof args.count === "number" ? args.count : undefined;

      const provider =
        typeof args.provider === "string"
          ? (args.provider as StockMediaProviderFilter)
          : "all";

      return services.stockMediaProvider.searchImages({
        query,
        count,
        provider,
      });
    }

    case "platform_searchStockVideos": {
      const query = typeof args.query === "string" ? args.query : "";
      const count = typeof args.count === "number" ? args.count : undefined;

      const provider =
        typeof args.provider === "string"
          ? (args.provider as StockMediaProviderFilter)
          : "all";

      return services.stockMediaProvider.searchVideos({
        query,
        count,
        provider,
      });
    }

    case "platform_getAppointment": {
      const appointmentId =
        typeof args.appointmentId === "string" ? args.appointmentId.trim() : "";

      if (!appointmentId) {
        return { available: false, error: "appointmentId is required" };
      }

      const appointment =
        await services.bookingService.getAppointment(appointmentId);

      if (!appointment) {
        return { available: false, error: "Appointment not found" };
      }

      return {
        available: true,
        appointment: {
          id: String(appointment._id),
          status: appointment.status,
          dateTime: appointment.dateTime,
          durationMinutes: appointment.totalDuration,
          note: appointment.note,
          customerId: String(appointment.customer?._id ?? ""),
          customerName: appointment.customer?.name,
          serviceId: String(appointment.service?._id ?? ""),
          serviceName: appointment.service?.name,
          memberId: String(appointment.member?._id ?? ""),
          memberName: appointment.member?.name,
        },
      };
    }

    case "platform_getAvailability": {
      const memberId =
        typeof args.memberId === "string" ? args.memberId.trim() : "";

      const startRaw = typeof args.start === "string" ? args.start : "";
      const endRaw = typeof args.end === "string" ? args.end : "";
      const start = new Date(startRaw);
      const end = new Date(endRaw);

      if (
        !memberId ||
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime())
      ) {
        return {
          available: false,
          error: "memberId, start, and end (ISO datetimes) are required",
        };
      }

      let durationMinutes = Math.floor(Number(args.durationMinutes) || 0);

      if (!durationMinutes) {
        const serviceId =
          typeof args.serviceId === "string" ? args.serviceId.trim() : "";

        if (serviceId) {
          const service = await services.catalogService.getService(serviceId);
          durationMinutes = catalogDurationMinutes(service);
        }
      }

      if (!durationMinutes || durationMinutes < 1) {
        durationMinutes = 60;
      }

      const slots = await services.bookingService.getAvailability(
        durationMinutes,
        memberId,
        { from: start, to: end },
      );

      return {
        available: true,
        memberId,
        start: start.toISOString(),
        end: end.toISOString(),
        durationMinutes,
        slots: slots.map((slot) => new Date(slot).toISOString()),
        softOverflowNote:
          "Slots may include soft overflow slightly outside strict windows (typically up to 30 minutes). Never treat far-outside times as valid.",
      };
    }

    case "platform_getDashboardOverview": {
      const now = new Date();
      const [pending, upcoming] = await Promise.all([
        services.bookingService.getPendingAppointmentsCount(now),
        services.bookingService.getNextAppointments(now, 8),
      ]);

      return {
        available: true,
        pendingAppointments: pending,
        upcomingAppointments: upcoming.map((appointment) => ({
          id: String(appointment._id),
          status: appointment.status,
          dateTime: appointment.dateTime,
          customerName: appointment.customer?.name,
          serviceName: appointment.service?.name,
          memberId: String(appointment.member?._id ?? ""),
        })),
      };
    }

    case "platform_getFinancialOverview": {
      const periodArg =
        typeof args.period === "string" ? args.period.trim() : "";

      const periods = [
        "thisWeek",
        "lastWeek",
        "thisMonth",
        "lastMonth",
        "thisYear",
        "lastYear",
        "allTime",
      ] as const;

      const period = periods.includes(periodArg as (typeof periods)[number])
        ? (periodArg as (typeof periods)[number])
        : "thisMonth";

      const startIso = typeof args.start === "string" ? args.start.trim() : "";
      const endIso = typeof args.end === "string" ? args.end.trim() : "";
      const startDate = startIso ? new Date(startIso) : undefined;
      const endDate = endIso ? new Date(endIso) : undefined;
      const hasCustomRange =
        Boolean(startDate && !Number.isNaN(startDate.getTime())) ||
        Boolean(endDate && !Number.isNaN(endDate.getTime()));

      const timeGroupingArg =
        typeof args.timeGrouping === "string" ? args.timeGrouping.trim() : "";

      const timeGrouping =
        timeGroupingArg === "day" ||
        timeGroupingArg === "week" ||
        timeGroupingArg === "month"
          ? timeGroupingArg
          : undefined;

      const includeSeries =
        typeof args.includeSeries === "boolean"
          ? args.includeSeries
          : undefined;

      const topServicesLimit =
        typeof args.topServicesLimit === "number"
          ? args.topServicesLimit
          : undefined;

      const overview = await services.paymentsService.getFinancialOverview({
        period: hasCustomRange ? undefined : period,
        range: hasCustomRange
          ? {
              ...(startDate && !Number.isNaN(startDate.getTime())
                ? { start: startDate }
                : {}),
              ...(endDate && !Number.isNaN(endDate.getTime())
                ? { end: endDate }
                : {}),
            }
          : undefined,
        includeSeries,
        timeGrouping,
        topServicesLimit,
      });

      return {
        available: true,
        ...overview,
      };
    }

    case "platform_searchDocs": {
      const query = typeof args.query === "string" ? args.query.trim() : "";

      if (!query) {
        return { available: false, error: "query is required" };
      }

      const limit = Math.min(
        20,
        Math.max(1, Math.floor(Number(args.limit) || 8)),
      );

      const items = searchDocs(query, limit);

      return {
        available: true,
        items,
        hint: items.length
          ? "Prefer linking users to item.url for deeper reading."
          : "No matching docs. Try shorter keywords (e.g. cancel, waitlist, gift card).",
      };
    }

    case "platform_askUser":
      return executeAskUser(args);

    default:
      return { error: `Unknown platform tool: ${name}` };
  }
}

export async function executePlatformTool(
  name: string,
  args: Record<string, unknown>,
  services: IServicesContainer,
  _user?: SessionUser,
): Promise<unknown> {
  const logger = getLoggerFactory("ai-tools")("executePlatformTool");
  const started = Date.now();

  logger.debug(
    { tool: name, argKeys: Object.keys(args) },
    "Executing platform tool",
  );

  try {
    const result = await executePlatformToolInner(name, args, services);
    logger.debug(
      {
        tool: name,
        durationMs: Date.now() - started,
        hasError:
          Boolean(result) &&
          typeof result === "object" &&
          "error" in (result as object),
      },
      "Platform tool completed",
    );

    return result;
  } catch (error) {
    logger.error(
      { err: error, tool: name, durationMs: Date.now() - started },
      "Platform tool failed",
    );

    throw error;
  }
}
