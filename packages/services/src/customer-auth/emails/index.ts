import { Language, resolveLanguageFromMap } from "@hacado/i18n";
import {
  TemplatesTemplate,
  TemplateTemplatesList,
} from "@hacado/types/templates";
import { customerOtpEmailTemplate as customerOtpEmailTemplateEn } from "./en/customer-otp";
import { customerOtpEmailTemplate as customerOtpEmailTemplateEs } from "./es/customer-otp";
import { customerOtpEmailTemplate as customerOtpEmailTemplateFr } from "./fr/customer-otp";
import { customerOtpEmailTemplate as customerOtpEmailTemplateUk } from "./uk/customer-otp";

export const CustomerOtpEmailTemplates: TemplateTemplatesList = {
  "customer-otp-email": {
    en: customerOtpEmailTemplateEn,
    fr: customerOtpEmailTemplateFr,
    es: customerOtpEmailTemplateEs,
    uk: customerOtpEmailTemplateUk,
  },
} as const;

export type BuiltInEmailTemplate = Extract<
  TemplatesTemplate,
  { type: "email" }
>;

export function getCustomerOtpEmail(language: Language): BuiltInEmailTemplate {
  const byLang = CustomerOtpEmailTemplates["customer-otp-email"];

  return (resolveLanguageFromMap(byLang, language) ??
    byLang.en!) as BuiltInEmailTemplate;
}
