import type { I18nFn } from "@hacado/i18n";
import type { WebsitePackId } from "./types";

/** Keep demo brand stories and claims out of pages created for a business. */
export function businessCopyTranslator(
  t: I18nFn<undefined, undefined>,
  packId: WebsitePackId,
  name?: string,
  description?: string,
): I18nFn<undefined, undefined> {
  const businessName = name?.trim();
  if (!businessName) return t;

  const book = t("install.wizard.finish.pageDefaults.home.bookNowLabel");
  const suppliedDescription = description?.trim();
  const about =
    suppliedDescription === `${businessName} - Book online with Hacado.`
      ? ""
      : suppliedDescription || "";

  const copy: Record<string, string> = {
    "home.heroTitle": businessName,
    "home.heroSubtitle": "",
    "home.servicesTitle": t(
      "install.wizard.finish.pageDefaults.home.ourServicesLabel",
    ),
    "home.servicesBody": "",
    "home.galleryTitle": t(
      "builder.pageBuilder.pageTemplates.shared.sampleGallery",
    ),
    "home.bookCta": book,
    "home.ctaTitle": businessName,
    "home.ctaBody": "",
    "about.title": businessName,
    "about.body1": about,
    "about.body2": "",
    "booking.title": book,
    "booking.body": "",
    "service.bullet1": "",
    "service.bullet2": "",
    "service.bullet3": "",
    "terms.title": t("install.wizard.finish.pageDefaults.terms.title"),
    "terms.intro": "",
    "terms.appointmentsBody": "",
    "terms.cancelBody": "",
    "terms.paymentsBody": "",
    "terms.liabilityBody": "",
    "terms.contactBody": "",
  };

  const prefix = `builder.pageBuilder.pageTemplates.${packId}.`;
  return new Proxy(t, {
    apply(target, thisArg, args) {
      const key =
        typeof args[0] === "string" && args[0].startsWith(prefix)
          ? args[0].slice(prefix.length)
          : "";

      return Object.hasOwn(copy, key)
        ? copy[key]
        : Reflect.apply(target, thisArg, args);
    },
  });
}
