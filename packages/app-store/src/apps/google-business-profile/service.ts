import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import {
  ApiRequest,
  ConnectedAppData,
  ConnectedAppError,
  ConnectedAppRequestError,
  ConnectedAppResponse,
  ConnectedAppUninstallResult,
  IConnectedApp,
  IConnectedAppProps,
  IEventSubscriber,
  INeedsAttentionApp,
  IOAuthConnectedApp,
  IScheduled,
  NeedsAttentionItem,
} from "@hacado/types/apps";
import type {
  Schedule,
  ScheduleExceptionEntity,
  ScheduleWeekDay,
} from "@hacado/types/configuration/schedule";
import {
  ORGANIZATION_DOMAIN_CHANGED_EVENT_TYPE,
  SCHEDULE_CHANGED_EVENT_TYPE,
  SETTINGS_UPDATED_EVENT_TYPE,
  systemEventSource,
  type EventEnvelope,
  type ScheduleChangedPayload,
  type SettingsUpdatedPayload,
} from "@hacado/types/events";
import type { AppJobRequest } from "@hacado/types/jobs";
import { OrganizationMember, SessionUser } from "@hacado/types/users";
import {
  WEEKLY_SCHEDULE_EXCEPTIONS_COLLECTION_NAME,
  weekToDateRange,
} from "@hacado/utils/schedule-exception";
import { decrypt, encrypt } from "@hacado/utils/server";
import { getWeekIdentifier } from "@hacado/utils/time";
import { getAdminUrl, getWebsiteUrl } from "@hacado/utils/website";
import { OAuth2Client } from "google-auth-library";
import { DateTime } from "luxon";
import { ObjectId } from "mongodb";
import { WEEKLY_SCHEDULE_APP_NAME } from "../weekly-schedule/const";
import {
  GBP_LOCATION_READ_MASK,
  GBP_REVIEWS_CACHE_TTL_SECONDS,
  GBP_REVIEWS_REFRESH_INTERVAL_SECONDS,
  GBP_REVIEWS_REFRESH_JOB_TYPE,
  GBP_SPECIAL_HOURS_LOOKAHEAD_DAYS,
  GOOGLE_BUSINESS_PROFILE_APP_NAME,
} from "./const";
import { GoogleBusinessProfileClient } from "./google-client";
import {
  buildListingDiff,
  categoriesFromLocation,
  postalAddressToStorefront,
  regularHoursToSchedule,
  sanitizeGbpDescription,
  scheduleToRegularHours,
  specialHoursFromResolvedDays,
  specialHoursToImportedDays,
  storefrontToPostalAddress,
  type GoogleLocation,
} from "./mapping";
import {
  listingActionRequestSchema,
  setCategoriesRequestSchema,
  setLocationRequestSchema,
  settingsRequestSchema,
  type GbpLocationListItem,
  type GbpReviewItem,
  type GoogleBusinessProfileConfiguration,
  type ListingField,
} from "./models";
import type {
  GoogleBusinessProfileAdminAllKeys,
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
} from "./translations/types";

type GoogleOAuthTokens = {
  access_token?: string | null;
  refresh_token?: string | null;
  scope?: string | null;
  id_token?: string | null;
  expiry_date?: number | null;
  token_type?: string | null;
};

const accessType = "offline";
const requiredScopes = [
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/business.manage",
];

const REQUIRES_LOCATION =
  "app_google-business-profile_admin.statusText.requires_location" satisfies GoogleBusinessProfileAdminAllKeys;

const PRIMARY_FIELDS: ListingField[] = ["name", "address", "categories"];

function statusTextKey(statusText: ConnectedAppData["statusText"]): string {
  if (typeof statusText === "string") return statusText;
  if (statusText && typeof statusText === "object" && "key" in statusText) {
    return String(statusText.key);
  }

  return "";
}

class GoogleBusinessProfileConnectedApp
  implements
    IOAuthConnectedApp,
    IEventSubscriber,
    INeedsAttentionApp,
    IScheduled,
    IConnectedApp
{
  protected readonly loggerFactory: LoggerFactory;

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "GoogleBusinessProfileConnectedApp",
      props.organizationId,
    );
  }

  public getNeedAttentionItems(
    appData: ConnectedAppData,
    _member: OrganizationMember | null,
    _user: SessionUser,
  ): NeedsAttentionItem<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >[] {
    const key = statusTextKey(appData.statusText);
    if (key !== REQUIRES_LOCATION && !key.includes("requires_location")) {
      return [];
    }

    return [
      {
        id: "requires-location",
        fingerprint: key || "requires-location",
        level: "warning",
        title: {
          key: "app_google-business-profile_admin.needsAttention.location.title",
        },
        description: {
          key: "app_google-business-profile_admin.needsAttention.location.description",
        },
        action: {
          type: "update-app",
          label: {
            key: "app_google-business-profile_admin.needsAttention.location.action",
          },
        },
        order: 50,
      },
    ];
  }

  public getRequiredPermissionForAdminCall() {
    return { resource: "app", action: "useCompany" } as const;
  }

  public async processAdminCall(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    slug: string[],
    request: Request,
  ): Promise<Response | undefined> {
    if (slug.length !== 1) return undefined;

    const route = slug[0];

    if (route === "locations" && request.method === "GET") {
      return Response.json(await this.listLocations(appData));
    }

    if (route === "location") {
      if (request.method === "GET") {
        return Response.json({
          accountName: appData.data?.accountName ?? "",
          locationName: appData.data?.locationName ?? "",
          title: appData.data?.title ?? "",
        });
      }

      if (request.method === "PUT") {
        const parsed = setLocationRequestSchema.safeParse(await request.json());
        if (!parsed.success) {
          throw new ConnectedAppRequestError(
            "invalid_google_business_profile_request",
            { request: parsed.error.message },
            400,
          );
        }

        await this.saveLocation(appData, parsed.data.location);
        return Response.json(null);
      }
    }

    if (route === "categories" && request.method === "GET") {
      return Response.json(await this.listCategories(appData));
    }

    if (route === "categories" && request.method === "PUT") {
      const parsed = setCategoriesRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.props.update({
        data: {
          ...(appData.data ?? {}),
          primaryCategory: parsed.data.primaryCategory,
          additionalCategories: parsed.data.additionalCategories ?? [],
        },
      });

      return Response.json(null);
    }

    if (route === "diff" && request.method === "GET") {
      return Response.json(await this.getDiff(appData));
    }

    if (route === "import" && request.method === "POST") {
      const parsed = listingActionRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.importFields(appData, parsed.data.fields);
      return Response.json(null);
    }

    if (route === "push" && request.method === "POST") {
      const parsed = listingActionRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      const needsConfirm = parsed.data.fields.some((field) =>
        PRIMARY_FIELDS.includes(field),
      );

      if (needsConfirm && !parsed.data.confirmPrimary) {
        throw new ConnectedAppRequestError(
          "primary_fields_require_confirmation",
          { fields: parsed.data.fields },
          400,
        );
      }

      await this.pushFields(appData, parsed.data.fields);
      return Response.json(null);
    }

    if (route === "settings" && request.method === "GET") {
      const { general } =
        await this.props.services.configurationService.getConfigurations(
          "general",
        );

      return Response.json({
        autoPushHours: appData.data?.autoPushHours ?? true,
        autoPushUrls: appData.data?.autoPushUrls ?? true,
        autoPushDescription: appData.data?.autoPushDescription ?? false,
        primaryCategory: appData.data?.primaryCategory,
        additionalCategories: appData.data?.additionalCategories ?? [],
        suggestedCategoryQuery: general.industry ?? "",
      });
    }

    if (route === "settings" && request.method === "PUT") {
      const parsed = settingsRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.props.update({
        data: { ...(appData.data ?? {}), ...parsed.data },
      });

      return Response.json(null);
    }

    if (route === "reviews" && request.method === "GET") {
      const url = new URL(request.url);
      const take = Number(url.searchParams.get("take") ?? "10");
      const sort =
        url.searchParams.get("sort") === "highest" ? "highest" : "newest";

      return Response.json(await this.listReviews(appData, { take, sort }));
    }

    return undefined;
  }

  public async getLoginUrl(appId: string): Promise<string> {
    const client = this.getOAuthClient();
    return client.generateAuthUrl({
      access_type: accessType,
      scope: requiredScopes,
      state: appId,
      prompt: "consent",
      include_granted_scopes: true,
      redirect_uri: this.getRedirectUri(),
    });
  }

  public async processRedirect(
    request: ApiRequest,
  ): Promise<ConnectedAppResponse> {
    const logger = this.loggerFactory("processRedirect");

    try {
      const url = new URL(request.url);
      const appId = url.searchParams.get("state") as string;
      const code = url.searchParams.get("code") as string;
      const client = this.getOAuthClient();

      if (!appId) {
        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.redirect_request_does_not_contain_app_id" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      if (!code) {
        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.redirect_request_does_not_contain_authorization_code" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      const tokenResponse = await client.getToken({
        code,
        redirect_uri: this.getRedirectUri(),
      });

      const tokens = tokenResponse.tokens;

      if (!tokens?.access_token || !tokens.refresh_token || !tokens.id_token) {
        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.app_was_not_authorized_properly" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      if (!requiredScopes.every((scope) => !!tokens.scope?.includes(scope))) {
        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.app_was_not_given_required_scopes" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      const ticket = await client.verifyIdToken({ idToken: tokens.id_token });
      const email = ticket.getPayload()?.email;
      if (!email) {
        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.failed_to_get_user_email" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      return {
        appId,
        token: {
          ...tokens,
          access_token: encrypt(tokens.access_token),
          refresh_token: encrypt(tokens.refresh_token),
        },
        account: { username: email },
      };
    } catch (error: any) {
      logger.error(
        { url: request.url, error: error?.message || error?.toString() },
        "Error processing Google Business Profile OAuth redirect",
      );

      throw error;
    }
  }

  public async afterOAuthConnected(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ): Promise<void> {
    if (appData.data?.locationName) {
      await this.scheduleReviewsRefresh(appData._id);
      return;
    }

    await this.props.update({
      status: "pending",
      statusText: REQUIRES_LOCATION,
      data: {
        ...(appData.data ?? {}),
        autoPushHours: appData.data?.autoPushHours ?? true,
        autoPushUrls: appData.data?.autoPushUrls ?? true,
        autoPushDescription: appData.data?.autoPushDescription ?? false,
      },
    });
  }

  public async onEvent(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    envelope: EventEnvelope,
  ): Promise<void> {
    if (appData.status !== "connected" || !appData.data?.locationName) return;
    if (envelope.source.actor !== "member") return;

    try {
      if (envelope.type === SETTINGS_UPDATED_EVENT_TYPE) {
        const payload = envelope.payload as SettingsUpdatedPayload;
        if (
          (payload.key === "schedule" || payload.key === "general") &&
          appData.data.autoPushHours !== false
        ) {
          await this.pushFields(appData, [
            "regularHours",
            "specialHours",
            "phone",
          ]);
        }

        if (payload.key === "brand" && appData.data.autoPushDescription) {
          await this.pushFields(appData, ["description"]);
        }

        if (payload.key === "brand" && appData.data.autoPushUrls !== false) {
          await this.pushFields(appData, ["website", "appointmentUrl"]);
        }

        return;
      }

      if (envelope.type === SCHEDULE_CHANGED_EVENT_TYPE) {
        const payload = envelope.payload as ScheduleChangedPayload;
        if (payload.memberIds?.length) return;
        if (appData.data.autoPushHours === false) return;

        await this.pushFields(appData, ["regularHours", "specialHours"]);
        return;
      }

      if (
        envelope.type === ORGANIZATION_DOMAIN_CHANGED_EVENT_TYPE &&
        appData.data.autoPushUrls !== false
      ) {
        await this.pushFields(appData, ["website", "appointmentUrl"]);
      }
    } catch (error) {
      this.loggerFactory("onEvent").error(
        { appId: appData._id, error },
        "Google Business Profile auto-push failed",
      );

      await this.props.update({
        statusText:
          "app_google-business-profile_admin.statusText.failed_to_sync" satisfies GoogleBusinessProfileAdminAllKeys,
      });
    }
  }

  public async processJob(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    jobData: AppJobRequest<{ type?: string }>,
  ): Promise<void> {
    if (jobData.type !== "app") return;
    if (jobData.payload?.type !== GBP_REVIEWS_REFRESH_JOB_TYPE) return;
    if (!appData.data?.locationName) return;

    await this.refreshReviews(appData);
  }

  public async listReviews(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    query: { take?: number; sort?: "newest" | "highest" } = {},
  ): Promise<{
    items: GbpReviewItem[];
    summary: { averageRating: number; reviewCount: number };
    unavailableReason?: string;
  }> {
    const fetchedAt = appData.data?.reviewsFetchedAt
      ? Date.parse(appData.data.reviewsFetchedAt)
      : 0;

    const stale =
      !fetchedAt ||
      Date.now() - fetchedAt > GBP_REVIEWS_CACHE_TTL_SECONDS * 1000;

    if (stale) {
      await this.refreshReviews(appData);
      const latest = await this.reloadAppData(appData._id);
      appData = latest ?? appData;
    }

    const take = Math.min(20, Math.max(1, query.take ?? 10));
    const items = [...(appData.data?.reviews ?? [])];
    if (query.sort === "highest") {
      items.sort((a, b) => b.rating - a.rating);
    }

    return {
      items: items.slice(0, take).map((item) => ({
        ...item,
        permalink: item.permalink || appData.data?.mapsUri,
      })),
      summary: appData.data?.reviewSummary ?? {
        averageRating: 0,
        reviewCount: 0,
      },
      unavailableReason: appData.data?.reviewsUnavailableReason,
    };
  }

  private async reloadAppData(appId: string) {
    const [data] = await this.props.services.connectedAppsService.getAppsData([
      appId,
    ]);

    return data as
      | ConnectedAppData<GoogleBusinessProfileConfiguration>
      | undefined;
  }

  private async listLocations(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ): Promise<GbpLocationListItem[]> {
    const client = await this.getApiClient(appData);
    const accounts = await client.listAccounts();
    const locations: GbpLocationListItem[] = [];

    for (const account of accounts) {
      const listed = await client.listLocations(
        account.name,
        "name,title,storefrontAddress",
      );

      for (const location of listed) {
        if (!location.name) continue;

        const address = storefrontToPostalAddress(location.storefrontAddress);
        locations.push({
          accountName: account.name,
          locationName: location.name,
          title: location.title || location.name,
          address: address
            ? [address.streetAddress, address.addressLocality]
                .filter(Boolean)
                .join(", ")
            : undefined,
        });
      }
    }

    return locations;
  }

  private async saveLocation(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    location: GbpLocationListItem,
  ) {
    const client = await this.getApiClient(appData);
    const details = await client.getLocation(
      location.locationName,
      GBP_LOCATION_READ_MASK,
    );

    const categories = categoriesFromLocation(details);

    await this.props.update({
      data: {
        ...(appData.data ?? {}),
        accountName: location.accountName,
        locationName: location.locationName,
        title: details.title || location.title,
        mapsUri: details.metadata?.mapsUri,
        primaryCategory:
          appData.data?.primaryCategory ?? categories.primaryCategory,
        additionalCategories:
          appData.data?.additionalCategories ?? categories.additionalCategories,
        autoPushHours: appData.data?.autoPushHours ?? true,
        autoPushUrls: appData.data?.autoPushUrls ?? true,
      },
      account: {
        username:
          (appData.account as { username?: string } | undefined)?.username ??
          "",
        additional: details.title || location.title,
      },
      status: "connected",
      statusText:
        "app_google-business-profile_admin.statusText.successfully_set_up" satisfies GoogleBusinessProfileAdminAllKeys,
    });

    await this.scheduleReviewsRefresh(appData._id);
    const latest = (await this.reloadAppData(appData._id)) ?? appData;
    await this.refreshReviews(latest);
  }

  private async listCategories(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const { general, brand } =
      await this.props.services.configurationService.getConfigurations(
        "general",
        "brand",
      );

    const client = await this.getApiClient(appData);
    return client.listCategories({
      regionCode: general.country || "US",
      languageCode: brand.language?.slice(0, 2) || "en",
    });
  }

  private async getDiff(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    if (!appData.data?.locationName) return [];

    const snapshot = await this.loadSnapshot(appData);
    return buildListingDiff(snapshot);
  }

  private async loadSnapshot(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const client = await this.getApiClient(appData);
    const location = await client.getLocation(
      appData.data!.locationName!,
      GBP_LOCATION_READ_MASK,
    );

    const { general, brand, schedule } =
      await this.props.services.configurationService.getConfigurations(
        "general",
        "brand",
        "schedule",
      );

    const organization =
      await this.props.services.organizationService.getOrganization();

    const websiteUrl = organization ? getWebsiteUrl(organization) : "";

    const bookingUrl =
      (websiteUrl &&
        (await this.props.services.pagesService.findBookingUrl(websiteUrl))) ||
      websiteUrl;

    const links = await client.listPlaceActionLinks(
      appData.data!.locationName!,
    );

    const appointmentUrl = links.find(
      (link) => link.placeActionType === "APPOINTMENT",
    )?.uri;

    const weekly = await this.getWeeklyScheduleApp();
    const specialHours = await this.buildSpecialHours(schedule.schedule);

    return {
      general,
      brand,
      schedule,
      websiteUrl,
      bookingUrl,
      categories: {
        primaryCategory: appData.data?.primaryCategory,
        additionalCategories: appData.data?.additionalCategories,
      },
      specialHours,
      location,
      appointmentUrl,
      weeklyScheduleInstalled: !!weekly,
    };
  }

  private async importFields(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    fields: ListingField[],
  ) {
    const snapshot = await this.loadSnapshot(appData);
    const { location } = snapshot;
    const general = { ...snapshot.general };
    const brand = { ...snapshot.brand };
    let schedule = snapshot.schedule.schedule;

    if (fields.includes("name") && location.title) {
      general.name = location.title;
    }

    if (fields.includes("phone")) {
      general.phone = location.phoneNumbers?.primaryPhone;
    }

    if (fields.includes("address")) {
      general.address = storefrontToPostalAddress(location.storefrontAddress);
    }

    if (fields.includes("description") && location.profile?.description) {
      brand.description = location.profile.description;
    }

    if (fields.includes("regularHours")) {
      schedule = regularHoursToSchedule(location.regularHours);
    }

    if (
      fields.includes("name") ||
      fields.includes("phone") ||
      fields.includes("address")
    ) {
      await this.props.services.configurationService.setConfiguration(
        "general",
        general,
        systemEventSource,
      );
    }

    if (fields.includes("description")) {
      await this.props.services.configurationService.setConfiguration(
        "brand",
        brand,
        systemEventSource,
      );
    }

    if (fields.includes("regularHours")) {
      await this.props.services.configurationService.setConfiguration(
        "schedule",
        { schedule },
        systemEventSource,
      );
    }

    if (fields.includes("categories")) {
      const categories = categoriesFromLocation(location);
      await this.props.update({
        data: {
          ...(appData.data ?? {}),
          primaryCategory: categories.primaryCategory,
          additionalCategories: categories.additionalCategories,
        },
      });
    }

    if (fields.includes("specialHours")) {
      await this.importSpecialHours(location);
    }
  }

  private async pushFields(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    fields: ListingField[],
  ) {
    if (!appData.data?.locationName) return;

    const snapshot = await this.loadSnapshot(appData);
    const client = await this.getApiClient(appData);
    const body: Record<string, unknown> = {};
    const masks: string[] = [];

    if (fields.includes("name")) {
      body.title = snapshot.general.name;
      masks.push("title");
    }

    if (fields.includes("phone")) {
      body.phoneNumbers = { primaryPhone: snapshot.general.phone };
      masks.push("phoneNumbers");
    }

    if (fields.includes("address")) {
      body.storefrontAddress = postalAddressToStorefront(
        snapshot.general.address,
        snapshot.general.country,
      );

      masks.push("storefrontAddress");
    }

    if (fields.includes("description")) {
      body.profile = {
        description: sanitizeGbpDescription(snapshot.brand.description),
      };

      masks.push("profile.description");
    }

    if (fields.includes("website")) {
      body.websiteUri = snapshot.websiteUrl;
      masks.push("websiteUri");
    }

    if (fields.includes("categories") && appData.data.primaryCategory) {
      body.categories = {
        primaryCategory: appData.data.primaryCategory,
        additionalCategories: appData.data.additionalCategories ?? [],
      };

      masks.push("categories");
    }

    if (fields.includes("regularHours")) {
      body.regularHours = scheduleToRegularHours(snapshot.schedule.schedule);
      masks.push("regularHours");
    }

    if (fields.includes("specialHours") && snapshot.weeklyScheduleInstalled) {
      body.specialHours = snapshot.specialHours;
      masks.push("specialHours");
    }

    if (masks.length) {
      await client.patchLocation(
        appData.data.locationName,
        masks.join(","),
        body,
      );
    }

    if (fields.includes("appointmentUrl") && snapshot.bookingUrl) {
      await client.upsertAppointmentLink(
        appData.data.locationName,
        snapshot.bookingUrl,
      );
    }
  }

  private async buildSpecialHours(defaultSchedule: Schedule | undefined) {
    const weekly = await this.getWeeklyScheduleApp();
    if (!weekly) return { specialHourPeriods: [] };

    const start = DateTime.utc().startOf("day");
    const end = start.plus({ days: GBP_SPECIAL_HOURS_LOOKAHEAD_DAYS });
    const overrides = await weekly.service.getSchedule(
      weekly.appData,
      start.toJSDate(),
      end.toJSDate(),
    );

    const dates: { date: string; weekDay: ScheduleWeekDay }[] = [];
    const resolved: Record<
      string,
      { shifts: { start: string; end: string }[]; source: string }
    > = {};

    for (let day = start; day <= end; day = day.plus({ days: 1 })) {
      const date = day.toISODate()!;
      const weekDay = day.weekday as ScheduleWeekDay;
      dates.push({ date, weekDay });
      if (overrides[date]) {
        resolved[date] = {
          shifts: overrides[date]!,
          source: overrides[date]!.length === 0 ? "holiday" : "company",
        };
      }
    }

    return specialHoursFromResolvedDays({
      dates,
      defaultSchedule,
      resolved,
    });
  }

  private async importSpecialHours(location: GoogleLocation) {
    const weekly = await this.getWeeklyScheduleApp();
    if (!weekly) return;

    const imported = specialHoursToImportedDays(location.specialHours);
    const byWeek = new Map<number, typeof imported>();
    for (const day of imported) {
      const week = getWeekIdentifier(
        DateTime.fromISO(day.date, { zone: "utc" }),
      );

      const list = byWeek.get(week) ?? [];
      list.push(day);
      byWeek.set(week, list);
    }

    const db = await this.props.getDbConnection();
    const collection = db.collection<ScheduleExceptionEntity>(
      WEEKLY_SCHEDULE_EXCEPTIONS_COLLECTION_NAME,
    );

    for (const [week, days] of byWeek) {
      const { startDate, endDate } = weekToDateRange(week);
      const filter = {
        organizationId: this.props.organizationId,
        appId: weekly.appData._id,
        scope: "company" as const,
        startDate,
        endDate,
      };

      const existing = await collection.findOne(filter);
      const holidays = new Set<ScheduleWeekDay>(existing?.holidays ?? []);
      const exceptionDays: ScheduleExceptionEntity["days"] = {
        ...(existing?.days ?? {}),
      };

      for (const day of days) {
        if (day.closed) {
          holidays.add(day.weekDay);
          delete exceptionDays[day.weekDay];
        } else {
          holidays.delete(day.weekDay);
          exceptionDays[day.weekDay] = day.shifts;
        }
      }

      await collection.updateOne(
        filter,
        {
          $set: {
            organizationId: this.props.organizationId,
            appId: weekly.appData._id,
            scope: "company",
            startDate,
            endDate,
            days: exceptionDays,
            holidays: [...holidays].sort((a, b) => a - b),
          },
          $setOnInsert: { _id: new ObjectId().toString() },
        },
        { upsert: true },
      );
    }

    await this.props.services.eventService.emit(
      SCHEDULE_CHANGED_EVENT_TYPE,
      {},
      systemEventSource,
    );
  }

  private async getWeeklyScheduleApp() {
    const apps = await this.props.services.connectedAppsService.getAppsByApp(
      WEEKLY_SCHEDULE_APP_NAME,
    );

    const connected = apps.find((app) => app.status === "connected") ?? apps[0];
    if (!connected) return undefined;

    const [appData] =
      await this.props.services.connectedAppsService.getAppsData([
        connected._id,
      ]);

    if (!appData) return undefined;

    const { service } =
      await this.props.services.connectedAppsService.getAppService<{
        getSchedule: (
          appData: ConnectedAppData,
          start: Date,
          end: Date,
          memberId?: string,
        ) => Promise<Record<string, { start: string; end: string }[]>>;
      }>(connected._id);

    if (!service.getSchedule) return undefined;

    return { appData, service };
  }

  private async refreshReviews(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    if (!appData.data?.locationName) return;

    try {
      const client = await this.getApiClient(appData);
      const listed = await client.listReviews(appData.data.locationName, 50);
      let summary = listed.summary;
      try {
        summary = await client.getReviewSummary(appData.data.locationName);
      } catch {
        // list payload already includes totals when Google returns them
      }

      const mapsUri = appData.data.mapsUri;
      await this.props.update({
        data: {
          ...(appData.data ?? {}),
          reviews: listed.reviews.map((review) => ({
            ...review,
            permalink: mapsUri,
          })),
          reviewSummary: summary,
          reviewsFetchedAt: new Date().toISOString(),
          reviewsUnavailableReason:
            summary.reviewCount === 0 && listed.reviews.length === 0
              ? "unverified-or-empty"
              : undefined,
        },
      });
    } catch (error) {
      this.loggerFactory("refreshReviews").error(
        { appId: appData._id, error },
        "Failed to refresh Google reviews",
      );

      await this.props.update({
        data: {
          ...(appData.data ?? {}),
          reviewsUnavailableReason: "unverified-or-empty",
        },
      });
    }
  }

  private async scheduleReviewsRefresh(appId: string) {
    try {
      await this.props.services.jobService.scheduleRepeatableJob(
        {
          type: "app",
          appId,
          payload: { type: GBP_REVIEWS_REFRESH_JOB_TYPE },
        },
        {
          id: `google-business-profile-reviews:${appId}`,
          every: GBP_REVIEWS_REFRESH_INTERVAL_SECONDS * 1000,
        },
      );
    } catch (error) {
      this.loggerFactory("scheduleReviewsRefresh").error(
        { appId, error },
        "Failed to schedule Google reviews refresh",
      );
    }
  }

  private getRedirectUri() {
    return `${getAdminUrl()}/apps/oauth/${GOOGLE_BUSINESS_PROFILE_APP_NAME}/redirect`;
  }

  private getOAuthClient() {
    const clientId = process.env.GOOGLE_BUSINESS_PROFILE_APP_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_BUSINESS_PROFILE_APP_CLIENT_SECRET;
    const redirectUri = this.getRedirectUri();

    if (!clientId || !clientSecret || !process.env.ADMIN_DOMAIN) {
      throw new ConnectedAppError(
        "app_google-business-profile_admin.statusText.missing_oauth_config" satisfies GoogleBusinessProfileAdminAllKeys,
      );
    }

    return new OAuth2Client({ clientId, clientSecret, redirectUri });
  }

  private async getApiClient(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const client = this.getOAuthClient();
    const token = appData.token as GoogleOAuthTokens | undefined;
    if (!token?.access_token || !token.refresh_token) {
      throw new Error("App is not authorized");
    }

    client.setCredentials({
      access_token: decrypt(token.access_token),
      refresh_token: decrypt(token.refresh_token),
      scope: token.scope ?? undefined,
      id_token: token.id_token ?? undefined,
      expiry_date: token.expiry_date ?? undefined,
      token_type: token.token_type ?? undefined,
    });

    client.on("tokens", async (tokens) => {
      await this.props.update({
        token: {
          ...token,
          ...tokens,
          access_token: encrypt(tokens.access_token!),
          refresh_token: encrypt(tokens.refresh_token || token.refresh_token!),
        },
      });
    });

    return new GoogleBusinessProfileClient(client);
  }

  public async unInstall(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ): Promise<ConnectedAppUninstallResult> {
    try {
      await this.props.services.jobService.removeRepeatableJob(
        `google-business-profile-reviews:${appData._id}`,
      );
    } catch (error) {
      this.loggerFactory("unInstall").error(
        { appId: appData._id, error },
        "Failed to remove Google reviews refresh job",
      );
    }

    return { success: true, code: "ok" };
  }
}

export default GoogleBusinessProfileConnectedApp;
