"use server";

import {
  GIFT_CARD_STUDIO_APP_NAME,
  WAITLIST_APP_NAME,
} from "@hacado/app-store";
import { generateId } from "@hacado/builder/helpers";
import { type LayoutTemplateService } from "@hacado/builder/types";
import type { Language } from "@hacado/i18n";
import { getI18nAsync } from "@hacado/i18n/server";
import { getLoggerFactory } from "@hacado/logger";
import {
  getPackLayoutBlocks,
  legalDocumentBlocks,
  packUsesOverlayHeader,
  suggestWebsitePackId,
  WEBSITE_PACK_IDS,
  WEBSITE_PACKS,
  type WebsitePackId,
} from "@hacado/page-builder/templates";
import { bodyTextToString } from "@hacado/rte/body-value";
import { markdownToBodyText } from "@hacado/rte/markdown";
import { flattenCatalogServiceIds } from "@hacado/types/configuration/booking";
import { systemEventSource } from "@hacado/types/events";
import { IServicesContainer } from "@hacado/types/services";
import { bookDefaultPage } from "../defaults/book";
import { footerDefaultPage } from "../defaults/footer";
import { giftCardsDefaultPage } from "../defaults/gift-cards";
import { homeDefaultPage, TemplateServiceArg } from "../defaults/home";
import { modifyDefaultPage } from "../defaults/modify";
import { serviceDefaultPage } from "../defaults/service";
import { smsLegalCopy } from "../defaults/sms-legal-copy";

type CompleteInstallPagesInput = {
  services: IServicesContainer;
  isCancelRescheduleEnabled: boolean;
  isBlogEnabled: boolean;
  isMyCabinetEnabled: boolean;
  language: Language;
  businessName: string;
  hasAddress: boolean;
  websitePackId?: string;
};

const generateSlug = (title: string): string => {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "") // Remove special characters except spaces and hyphens
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, ""); // Remove leading/trailing hyphens
};

const DEFAULT_HEADER_NAME = "Default Header";
const OVERLAY_HEADER_NAME = "Overlay Header";
const DEFAULT_FOOTER_NAME = "Default Footer";
const DEFAULT_HOME_TITLE = "Home";

type HeaderMenuArgs = {
  isBlogEnabled: boolean;
  isMyCabinetEnabled: boolean;
  isCancelRescheduleEnabled: boolean;
  bookLabel: string;
  blogLabel: string;
  myCabinetLabel: string;
  manageAppointmentLabel: string;
};

function buildDefaultHeaderMenu(args: HeaderMenuArgs) {
  return [
    ...(args.isBlogEnabled
      ? [
          {
            type: "button" as const,
            label: args.blogLabel,
            url: "/blog",
            variant: "ghost" as const,
            size: "default" as const,
          },
        ]
      : []),
    ...(args.isMyCabinetEnabled
      ? [
          {
            type: "button" as const,
            label: args.myCabinetLabel,
            url: "/my-cabinet",
            variant: "ghost" as const,
            size: "default" as const,
          },
        ]
      : args.isCancelRescheduleEnabled
        ? [
            {
              type: "button" as const,
              label: args.manageAppointmentLabel,
              url: "/book/modify",
              variant: "ghost" as const,
              size: "default" as const,
            },
          ]
        : []),
    {
      type: "button" as const,
      label: args.bookLabel,
      url: "/book",
      variant: "primary" as const,
      size: "default" as const,
    },
  ];
}

function buildOverlayHeaderMenu(args: HeaderMenuArgs) {
  const lightText = "0 0% 100%";
  const scrolledText = "var(--value-foreground-color)";
  const ghostLink = (label: string, url: string) => ({
    type: "button" as const,
    label,
    url,
    variant: "ghost" as const,
    size: "default" as const,
    textColor: lightText,
    scrolled: { textColor: scrolledText },
  });

  return [
    ...(args.isBlogEnabled ? [ghostLink(args.blogLabel, "/blog")] : []),
    ...(args.isMyCabinetEnabled
      ? [ghostLink(args.myCabinetLabel, "/my-cabinet")]
      : args.isCancelRescheduleEnabled
        ? [ghostLink(args.manageAppointmentLabel, "/book/modify")]
        : []),
    {
      type: "button" as const,
      label: args.bookLabel,
      url: "/book",
      variant: "primary" as const,
      size: "default" as const,
    },
  ];
}

async function upsertHeaderByName(
  services: IServicesContainer,
  name: string,
  headerData: Record<string, unknown>,
): Promise<string> {
  const pagesService = services.pagesService;
  const headers = await pagesService.getPageHeaders({
    search: name,
    limit: 50,
    offset: 0,
  });

  const existing = headers.items.find((item) => item.name === name);
  if (existing) {
    await pagesService.updatePageHeader(
      existing._id,
      headerData as any,
      systemEventSource,
    );

    return existing._id;
  }

  const created = await pagesService.createPageHeader(
    headerData as any,
    systemEventSource,
  );

  return created._id;
}

async function upsertDefaultHeader(
  services: IServicesContainer,
  menuArgs: HeaderMenuArgs,
): Promise<string> {
  const logger = getLoggerFactory("InstallActions")("upsertDefaultHeader");
  logger.debug("Upserting default header");
  const headerId = await upsertHeaderByName(services, DEFAULT_HEADER_NAME, {
    name: DEFAULT_HEADER_NAME,
    showLogo: true,
    position: "sticky",
    sticky: true,
    shadow: false,
    backdropBlur: false,
    scrolled: {
      shadow: true,
      backdropBlur: true,
    },
    menu: buildDefaultHeaderMenu(menuArgs),
  });

  logger.debug({ headerId }, "Upserted default header");
  return headerId;
}

async function upsertOverlayHeader(
  services: IServicesContainer,
  menuArgs: HeaderMenuArgs,
): Promise<string> {
  const logger = getLoggerFactory("InstallActions")("upsertOverlayHeader");
  logger.debug("Upserting overlay header");
  const lightText = "0 0% 100%";
  const scrolledText = "var(--value-foreground-color)";
  const headerId = await upsertHeaderByName(services, OVERLAY_HEADER_NAME, {
    name: OVERLAY_HEADER_NAME,
    showLogo: true,
    position: "fixed",
    sticky: false,
    shadow: false,
    backdropBlur: false,
    backgroundColor: "transparent",
    textColor: lightText,
    fullWidthContent: false,
    scrolled: {
      backgroundColor: "var(--value-background-color)",
      textColor: scrolledText,
      shadow: true,
      backdropBlur: true,
    },
    menu: buildOverlayHeaderMenu(menuArgs),
  });

  logger.debug({ headerId }, "Upserted overlay header");
  return headerId;
}

function getByPath(
  value: Record<string, unknown>,
  path: string,
): string | undefined {
  let current: unknown = value;
  for (const part of path.split(".")) {
    if (!current || typeof current !== "object") return undefined;

    current = (current as Record<string, unknown>)[part];
  }

  return typeof current === "string" ? current : undefined;
}

function replaceSimpleTokens(
  template: string,
  context: Record<string, unknown>,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, token) => {
    if (token === ".") {
      const self = context["."];
      return typeof self === "string" ? self : "";
    }

    const value = getByPath(context, token);
    return value ?? "";
  });
}

function toJsonString(value: unknown): string {
  return JSON.stringify(value);
}

type InstallPageDefaultsLabels = {
  headerBookLabel: string;
  headerBlogLabel: string;
  headerMyCabinetLabel: string;
  footer: {
    contactUsLabel: string;
    phoneLabel: string;
    emailLabel: string;
    addressLabel: string;
    bookNowLabel: string;
    cancelOrRescheduleLabel: string;
    policiesLabel: string;
    privacyLabel: string;
    termsLabel: string;
  };
  homeLabels: {
    title: string;
    description: string;
    cancelOrRescheduleLabel: string;
    bookNowLabel: string;
    ourServicesLabel: string;
    galleryLabel: string;
    learnMoreLabel: string;
  };
  bookLabels: {
    bookNowLabel: string;
    manageYourAppointment: string;
    policiesText: string;
  };
  giftCardStudioLabels: { title: string };
};

async function getInstallPageDefaultsLabels(
  language: Language,
): Promise<InstallPageDefaultsLabels> {
  const logger = getLoggerFactory("InstallActions")(
    "getInstallPageDefaultsLabels",
  );

  logger.debug({ language }, "Resolving install page default labels");
  const t = await getI18nAsync({ locale: language, namespace: "install" });
  return {
    headerBookLabel: t("wizard.finish.pageDefaults.header.bookLabel"),
    headerBlogLabel: t("wizard.finish.pageDefaults.header.blogLabel"),
    headerMyCabinetLabel: t("wizard.finish.pageDefaults.header.myCabinetLabel"),
    footer: {
      contactUsLabel: t("wizard.finish.pageDefaults.footer.contactUsLabel"),
      phoneLabel: t("wizard.finish.pageDefaults.footer.phoneLabel"),
      emailLabel: t("wizard.finish.pageDefaults.footer.emailLabel"),
      addressLabel: t("wizard.finish.pageDefaults.footer.addressLabel"),
      bookNowLabel: t("wizard.finish.pageDefaults.footer.bookNowLabel"),
      cancelOrRescheduleLabel: t(
        "wizard.finish.pageDefaults.footer.cancelOrRescheduleLabel",
      ),
      policiesLabel: t("wizard.finish.pageDefaults.footer.policiesLabel"),
      privacyLabel: t("wizard.finish.pageDefaults.footer.privacyLabel"),
      termsLabel: t("wizard.finish.pageDefaults.footer.termsLabel"),
    },
    homeLabels: {
      title: t("wizard.finish.pageDefaults.home.title"),
      description: t("wizard.finish.pageDefaults.home.description"),
      cancelOrRescheduleLabel: t(
        "wizard.finish.pageDefaults.home.cancelOrRescheduleLabel",
      ),
      bookNowLabel: t("wizard.finish.pageDefaults.home.bookNowLabel"),
      ourServicesLabel: t("wizard.finish.pageDefaults.home.ourServicesLabel"),
      galleryLabel: t("wizard.finish.pageDefaults.home.galleryLabel"),
      learnMoreLabel: t("wizard.finish.pageDefaults.home.learnMoreLabel"),
    },
    bookLabels: {
      bookNowLabel: t("wizard.finish.pageDefaults.book.bookNowLabel"),
      manageYourAppointment: t(
        "wizard.finish.pageDefaults.book.manageYourAppointment",
      ),
      policiesText: t("wizard.finish.pageDefaults.book.policiesText"),
    },
    giftCardStudioLabels: {
      title: t("wizard.finish.pageDefaults.giftCards.title"),
    },
  };
}

async function getTemplateServices(
  services: IServicesContainer,
): Promise<TemplateServiceArg[]> {
  const logger = getLoggerFactory("InstallActions")("getTemplateServices");
  logger.debug("Building template services payload");
  const booking =
    (await services.configurationService.getConfiguration("booking")) ?? null;

  const optionIds = flattenCatalogServiceIds(booking?.catalog);

  const output: TemplateServiceArg[] = [];
  for (const optionId of optionIds) {
    const option = await services.catalogService.getService(optionId);
    if (!option) continue;

    const descriptionMarkdown =
      typeof option.description === "string" ? option.description : "";

    const description = markdownToBodyText(descriptionMarkdown);

    const slug = generateSlug(option.name ?? "");
    output.push({
      id: optionId,
      name: String(option.name ?? "").trim() || "Service",
      description,
      slug,
      pageSlug: `service/${slug}`,
    });
  }

  logger.debug({ count: output.length }, "Built template services payload");
  return output;
}

function toLayoutServices(
  templateServices: TemplateServiceArg[],
): LayoutTemplateService[] {
  return templateServices.map((service) => ({
    id: service.id,
    name: service.name,
    description: bodyTextToString(service.description).trim(),
    slug: service.slug,
    pageSlug: service.pageSlug,
  }));
}

function resolveWebsitePackId(raw?: string | null): WebsitePackId {
  if (raw && (WEBSITE_PACK_IDS as string[]).includes(raw)) {
    return raw as WebsitePackId;
  }

  return suggestWebsitePackId() ?? "professional";
}

function pageContentFromBlocks(children: unknown[]) {
  return {
    id: generateId(),
    type: "PageLayout" as const,
    data: {
      fontFamily: "PRIMARY",
      fullWidth: true,
      children: children.filter(Boolean),
    },
  };
}

async function upsertPackPage(
  services: IServicesContainer,
  args: {
    slug: string;
    title: string;
    description: string;
    keywords: string;
    headerId: string;
    footerId: string;
    content: unknown;
    published?: boolean;
  },
): Promise<string> {
  const pagesService = services.pagesService;
  const existing = await pagesService.getPageBySlug(args.slug);
  const pageData = {
    title: args.title,
    description: args.description,
    keywords: args.keywords,
    slug: args.slug,
    published: args.published ?? true,
    publishDate: new Date(),
    headerId: args.headerId,
    footerId: args.footerId,
    content: args.content,
  };

  if (existing) {
    await pagesService.updatePage(existing._id, pageData, systemEventSource);
    return existing._id;
  }

  const created = await pagesService.createPage(pageData, systemEventSource);
  return created._id;
}

async function enableInstallSms(
  services: IServicesContainer,
  privacyPageId: string,
  termsPageId: string,
) {
  await services.configurationService.setConfiguration(
    "textMessaging",
    { enabled: true, privacyPageId, termsPageId },
    systemEventSource,
  );
}

async function upsertDefaultFooter(
  services: IServicesContainer,
  hasAddress: boolean,
  footerLabels: Record<string, string>,
  isMyCabinetEnabled: boolean,
  isCancelRescheduleEnabled: boolean,
  myCabinetLabel: string,
  manageAppointmentLabel: string,
): Promise<string> {
  const logger = getLoggerFactory("InstallActions")("upsertDefaultFooter");
  logger.debug("Upserting default footer");
  const pagesService = services.pagesService;
  const footers = await pagesService.getPageFooters({
    search: DEFAULT_FOOTER_NAME,
    limit: 50,
    offset: 0,
  });

  const existing = footers.items.find(
    (item) => item.name === DEFAULT_FOOTER_NAME,
  );

  const footerContent = footerDefaultPage(
    hasAddress,
    footerLabels,
    isMyCabinetEnabled,
    isCancelRescheduleEnabled,
    myCabinetLabel,
    manageAppointmentLabel,
  );

  const footerData = {
    name: DEFAULT_FOOTER_NAME,
    content: footerContent,
  };

  if (existing) {
    await pagesService.updatePageFooter(
      existing._id,
      footerData,
      systemEventSource,
    );

    logger.debug({ footerId: existing._id }, "Updated default footer");
    return existing._id;
  }

  const created = await pagesService.createPageFooter(
    footerData,
    systemEventSource,
  );

  logger.debug({ footerId: created._id }, "Created default footer");
  return created._id;
}

async function upsertDefaultHomePage(
  services: IServicesContainer,
  args: {
    businessName: string;
    language: Language;
    headerId: string;
    footerId: string;
    homeLabels: Record<string, string>;
    templateServices: TemplateServiceArg[];
    isMyCabinetEnabled: boolean;
    isCancelRescheduleEnabled: boolean;
    myCabinetLabel: string;
    manageAppointmentLabel: string;
  },
): Promise<void> {
  const logger = getLoggerFactory("InstallActions")("upsertDefaultHomePage");
  logger.debug("Upserting default home page");
  const pagesService = services.pagesService;
  const homePage = await pagesService.getPageBySlug("home");

  const homeContent = homeDefaultPage(
    args.templateServices,
    args.homeLabels,
    args.isMyCabinetEnabled,
    args.isCancelRescheduleEnabled,
    args.myCabinetLabel,
    args.manageAppointmentLabel,
  );

  const pageData = {
    title: DEFAULT_HOME_TITLE,
    description: `${args.businessName} home page`,
    keywords: `${args.businessName}, booking, services`,
    slug: "home",
    published: true,
    publishDate: new Date(),
    headerId: args.headerId,
    footerId: args.footerId,
    content: homeContent,
  };

  if (homePage) {
    await pagesService.updatePage(homePage._id, pageData, systemEventSource);
    logger.debug(
      { pageId: homePage._id, slug: "home" },
      "Updated default home page",
    );

    return;
  }

  await pagesService.createPage(pageData, systemEventSource);
  logger.debug({ slug: "home" }, "Created default home page");
}

async function upsertDefaultBookPage(
  services: IServicesContainer,
  args: {
    businessName: string;
    language: Language;
    headerId: string;
    footerId: string;
    bookLabels: Record<string, string>;
  },
): Promise<void> {
  const logger = getLoggerFactory("InstallActions")("upsertDefaultBookPage");
  logger.debug("Upserting default book page");
  const pagesService = services.pagesService;
  const bookPage = await pagesService.getPageBySlug("book");
  const waitlistApp = (
    await services.connectedAppsService.getAppsByApp(WAITLIST_APP_NAME)
  )[0];

  const bookContent = bookDefaultPage(waitlistApp?._id, args.bookLabels);

  const pageData = {
    title: args.bookLabels.bookNowLabel || "Book now",
    description: `${args.businessName} booking page`,
    keywords: `${args.businessName}, book, appointment`,
    slug: "book",
    published: true,
    publishDate: new Date(),
    headerId: args.headerId,
    footerId: args.footerId,
    content: bookContent,
  };

  if (bookPage) {
    await pagesService.updatePage(bookPage._id, pageData, systemEventSource);
    logger.debug(
      { pageId: bookPage._id, slug: "book" },
      "Updated default book page",
    );

    return;
  }

  await pagesService.createPage(pageData, systemEventSource);
  logger.debug({ slug: "book" }, "Created default book page");
}

async function upsertDefaultModifyPage(
  services: IServicesContainer,
  isCancelRescheduleEnabled: boolean,
  args: {
    businessName: string;
    language: Language;
    headerId: string;
    footerId: string;
    bookLabels: Record<string, string>;
  },
): Promise<void> {
  const logger = getLoggerFactory("InstallActions")("upsertDefaultModifyPage");
  logger.debug("Upserting default modify page");
  const pagesService = services.pagesService;
  const modifyPage = await pagesService.getPageBySlug("book/modify");

  const modifyContent = modifyDefaultPage(args.bookLabels);

  const pageData = {
    title: args.bookLabels.manageYourAppointment || "Manage appointment",
    description: `${args.businessName} modify appointment page`,
    keywords: `${args.businessName}, appointment, modify, cancel, reschedule`,
    slug: "book/modify",
    published: isCancelRescheduleEnabled,
    publishDate: new Date(),
    headerId: args.headerId,
    footerId: args.footerId,
    content: modifyContent,
  };

  if (modifyPage) {
    await pagesService.updatePage(modifyPage._id, pageData, systemEventSource);
    logger.debug(
      { pageId: modifyPage._id, slug: "book/modify" },
      "Updated default modify page",
    );

    return;
  }

  await pagesService.createPage(pageData, systemEventSource);
  logger.debug({ slug: "book/modify" }, "Created default modify page");
}

async function upsertDefaultGiftCardsPage(
  services: IServicesContainer,
  args: {
    businessName: string;
    language: Language;
    headerId: string;
    footerId: string;
    giftCardStudioLabels: Record<string, string>;
  },
): Promise<void> {
  const logger = getLoggerFactory("InstallActions")(
    "upsertDefaultGiftCardsPage",
  );

  logger.debug("Upserting default gift cards page");
  const giftCardStudioApp = (
    await services.connectedAppsService.getAppsByApp(GIFT_CARD_STUDIO_APP_NAME)
  )[0];

  if (!giftCardStudioApp) {
    logger.debug("Gift card studio app not installed");
    return;
  }

  const giftCardStudioAppId = giftCardStudioApp._id;

  const pagesService = services.pagesService;
  const giftCardsPage = await pagesService.getPageBySlug("gift-cards");

  const giftCardsContent = giftCardsDefaultPage(
    giftCardStudioAppId,
    args.giftCardStudioLabels,
  );

  const pageData = {
    title: args.giftCardStudioLabels.title || "Gift cards",
    description: `${args.businessName} purchase gift cards`,
    keywords: `${args.businessName}, gift cards`,
    slug: "gift-cards",
    published: true,
    publishDate: new Date(),
    headerId: args.headerId,
    footerId: args.footerId,
    content: giftCardsContent,
  };

  if (giftCardsPage) {
    await pagesService.updatePage(
      giftCardsPage._id,
      pageData,
      systemEventSource,
    );

    logger.debug(
      { pageId: giftCardsPage._id, slug: "gift-cards" },
      "Updated default gift cards page",
    );

    return;
  }

  await pagesService.createPage(pageData, systemEventSource);
  logger.debug({ slug: "gift-cards" }, "Created default gift cards page");
}

async function upsertDefaultServicesPage(
  services: IServicesContainer,
  args: {
    businessName: string;
    language: Language;
    headerId: string;
    footerId: string;
    services: TemplateServiceArg[];
    bookLabels: Record<string, string>;
  },
): Promise<void> {
  const logger = getLoggerFactory("InstallActions")(
    "upsertDefaultServicesPage",
  );

  logger.debug("Upserting default services pages for each service");
  const pagesService = services.pagesService;

  for (const service of args.services) {
    logger.debug(
      { serviceId: service.id, serviceName: service.name },
      "Upserting default services page for service",
    );

    const servicesPage = await pagesService.getPageBySlug(service.pageSlug);

    const servicesContent = serviceDefaultPage(service, args.bookLabels);

    const pageData = {
      title: service.name,
      description: `${args.businessName} ${service.name}`,
      keywords: `${args.businessName}, service, ${service.name}`,
      slug: service.pageSlug,
      published: true,
      publishDate: new Date(),
      headerId: args.headerId,
      footerId: args.footerId,
      content: servicesContent,
    };

    if (servicesPage) {
      await pagesService.updatePage(
        servicesPage._id,
        pageData,
        systemEventSource,
      );

      logger.debug(
        {
          pageId: servicesPage._id,
          slug: service.pageSlug,
          serviceId: service.id,
          serviceName: service.name,
        },
        "Updated default services page for service",
      );

      continue;
    }

    await pagesService.createPage(pageData, systemEventSource);
    logger.debug(
      {
        slug: service.pageSlug,
        serviceId: service.id,
        serviceName: service.name,
      },
      "Created default services page for service",
    );
  }

  logger.debug("Created default services pages for each service");
}

export async function createInstallDefaultPages(
  input: CompleteInstallPagesInput,
): Promise<{
  headerId: string;
  overlayHeaderId: string;
  footerId: string;
  labels: InstallPageDefaultsLabels;
}> {
  const logger = getLoggerFactory("InstallActions")(
    "createInstallDefaultPages",
  );

  logger.debug({ language: input.language }, "Creating install default pages");

  const labels = await getInstallPageDefaultsLabels(input.language);
  const templateServices = await getTemplateServices(input.services);
  const layoutServices = toLayoutServices(templateServices);
  const packId = resolveWebsitePackId(input.websitePackId);
  const pack = WEBSITE_PACKS[packId];
  const t = await getI18nAsync({ locale: input.language });
  const brand =
    await input.services.configurationService.getConfiguration("brand");

  const layoutCtx = {
    services: layoutServices,
    businessName: input.businessName,
    businessDescription: brand?.description,
  };

  const myCabinetLabel = labels.headerMyCabinetLabel;
  const manageAppointmentLabel = labels.bookLabels.manageYourAppointment;
  const menuArgs: HeaderMenuArgs = {
    isBlogEnabled: input.isBlogEnabled,
    isMyCabinetEnabled: input.isMyCabinetEnabled,
    isCancelRescheduleEnabled: input.isCancelRescheduleEnabled,
    bookLabel: labels.headerBookLabel,
    blogLabel: labels.headerBlogLabel,
    myCabinetLabel,
    manageAppointmentLabel,
  };

  const headerId = await upsertDefaultHeader(input.services, menuArgs);
  const overlayHeaderId = await upsertOverlayHeader(input.services, menuArgs);
  const homeHeaderId = packUsesOverlayHeader(pack.hero)
    ? overlayHeaderId
    : headerId;

  const footerId = await upsertDefaultFooter(
    input.services,
    input.hasAddress,
    labels.footer,
    input.isMyCabinetEnabled,
    input.isCancelRescheduleEnabled,
    myCabinetLabel,
    manageAppointmentLabel,
  );

  await upsertPackPage(input.services, {
    slug: "home",
    title: DEFAULT_HOME_TITLE,
    description: `${input.businessName} home page`,
    keywords: `${input.businessName}, booking, services`,
    headerId: homeHeaderId,
    footerId,
    content: pageContentFromBlocks(
      getPackLayoutBlocks(packId, "home", t, layoutCtx),
    ),
  });

  await upsertPackPage(input.services, {
    slug: "book",
    title: labels.bookLabels.bookNowLabel || "Book now",
    description: `${input.businessName} booking page`,
    keywords: `${input.businessName}, book, appointment`,
    headerId,
    footerId,
    content: pageContentFromBlocks(
      getPackLayoutBlocks(packId, "booking", t, layoutCtx),
    ),
  });

  await upsertDefaultModifyPage(
    input.services,
    input.isCancelRescheduleEnabled,
    {
      businessName: input.businessName,
      language: input.language,
      headerId,
      footerId,
      bookLabels: labels.bookLabels,
    },
  );

  for (const service of layoutServices) {
    await upsertPackPage(input.services, {
      slug: service.pageSlug,
      title: service.name,
      description: `${input.businessName} ${service.name}`,
      keywords: `${input.businessName}, service, ${service.name}`,
      headerId,
      footerId,
      content: pageContentFromBlocks(
        getPackLayoutBlocks(packId, "service", t, layoutCtx, service),
      ),
    });
  }

  await upsertPackPage(input.services, {
    slug: "about",
    title: "About",
    description: `${input.businessName} about`,
    keywords: `${input.businessName}, about`,
    headerId,
    footerId,
    content: pageContentFromBlocks(
      getPackLayoutBlocks(packId, "about", t, layoutCtx),
    ),
  });

  const legalDate = new Intl.DateTimeFormat(input.language, {
    dateStyle: "long",
  }).format(new Date());

  const installT = await getI18nAsync({
    locale: input.language,
    namespace: "install",
  });

  const privacy = smsLegalCopy(
    installT,
    input.businessName,
    legalDate,
    "privacy",
  );

  const terms = smsLegalCopy(installT, input.businessName, legalDate, "terms");

  const privacyPageId = await upsertPackPage(input.services, {
    slug: "privacy",
    title: privacy.title,
    description: `${input.businessName} privacy policy`,
    keywords: `${input.businessName}, privacy, sms`,
    headerId,
    footerId,
    content: pageContentFromBlocks(legalDocumentBlocks(privacy)),
  });

  const termsPageId = await upsertPackPage(input.services, {
    slug: "terms",
    title: terms.title,
    description: `${input.businessName} terms`,
    keywords: `${input.businessName}, terms, sms`,
    headerId,
    footerId,
    content: pageContentFromBlocks(legalDocumentBlocks(terms)),
  });

  await enableInstallSms(input.services, privacyPageId, termsPageId);

  await upsertDefaultGiftCardsPage(input.services, {
    businessName: input.businessName,
    language: input.language,
    headerId,
    footerId,
    giftCardStudioLabels: labels.giftCardStudioLabels,
  });

  logger.debug(
    { language: input.language, packId },
    "Created install default pages",
  );

  return { headerId, overlayHeaderId, footerId, labels };
}
