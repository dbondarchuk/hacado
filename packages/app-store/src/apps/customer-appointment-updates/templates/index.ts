import { Language, resolveLanguageFromMap } from "@hacado/i18n";
import {
  TemplatesTemplate,
  TemplateTemplatesList,
} from "@hacado/types/templates";
import { AppointmentUpdateEventKey } from "../models";
import { appointmentCanceledEmailTemplate as appointmentCanceledEmailTemplateEn } from "./en/email/appointment-canceled";
import { appointmentConfirmedEmailTemplate as appointmentConfirmedEmailTemplateEn } from "./en/email/appointment-confirmed";
import { appointmentCreatedEmailTemplate as appointmentCreatedEmailTemplateEn } from "./en/email/appointment-created";
import { appointmentDeclinedEmailTemplate as appointmentDeclinedEmailTemplateEn } from "./en/email/appointment-declined";
import { appointmentNoShowEmailTemplate as appointmentNoShowEmailTemplateEn } from "./en/email/appointment-no-show";
import { appointmentRescheduledEmailTemplate as appointmentRescheduledEmailTemplateEn } from "./en/email/appointment-rescheduled";
import { appointmentCanceledTextMessageTemplate as appointmentCanceledTextMessageTemplateEn } from "./en/text-message/appointment-canceled";
import { appointmentConfirmedTextMessageTemplate as appointmentConfirmedTextMessageTemplateEn } from "./en/text-message/appointment-confirmed";
import { appointmentCreatedTextMessageTemplate as appointmentCreatedTextMessageTemplateEn } from "./en/text-message/appointment-created";
import { appointmentDeclinedTextMessageTemplate as appointmentDeclinedTextMessageTemplateEn } from "./en/text-message/appointment-declined";
import { appointmentNoShowTextMessageTemplate as appointmentNoShowTextMessageTemplateEn } from "./en/text-message/appointment-no-show";
import { appointmentRescheduledTextMessageTemplate as appointmentRescheduledTextMessageTemplateEn } from "./en/text-message/appointment-rescheduled";
import { appointmentCanceledEmailTemplate as appointmentCanceledEmailTemplateEs } from "./es/email/appointment-canceled";
import { appointmentConfirmedEmailTemplate as appointmentConfirmedEmailTemplateEs } from "./es/email/appointment-confirmed";
import { appointmentCreatedEmailTemplate as appointmentCreatedEmailTemplateEs } from "./es/email/appointment-created";
import { appointmentDeclinedEmailTemplate as appointmentDeclinedEmailTemplateEs } from "./es/email/appointment-declined";
import { appointmentNoShowEmailTemplate as appointmentNoShowEmailTemplateEs } from "./es/email/appointment-no-show";
import { appointmentRescheduledEmailTemplate as appointmentRescheduledEmailTemplateEs } from "./es/email/appointment-rescheduled";
import { appointmentCanceledTextMessageTemplate as appointmentCanceledTextMessageTemplateEs } from "./es/text-message/appointment-canceled";
import { appointmentConfirmedTextMessageTemplate as appointmentConfirmedTextMessageTemplateEs } from "./es/text-message/appointment-confirmed";
import { appointmentCreatedTextMessageTemplate as appointmentCreatedTextMessageTemplateEs } from "./es/text-message/appointment-created";
import { appointmentDeclinedTextMessageTemplate as appointmentDeclinedTextMessageTemplateEs } from "./es/text-message/appointment-declined";
import { appointmentNoShowTextMessageTemplate as appointmentNoShowTextMessageTemplateEs } from "./es/text-message/appointment-no-show";
import { appointmentRescheduledTextMessageTemplate as appointmentRescheduledTextMessageTemplateEs } from "./es/text-message/appointment-rescheduled";
import { appointmentCanceledEmailTemplate as appointmentCanceledEmailTemplateFr } from "./fr/email/appointment-canceled";
import { appointmentConfirmedEmailTemplate as appointmentConfirmedEmailTemplateFr } from "./fr/email/appointment-confirmed";
import { appointmentCreatedEmailTemplate as appointmentCreatedEmailTemplateFr } from "./fr/email/appointment-created";
import { appointmentDeclinedEmailTemplate as appointmentDeclinedEmailTemplateFr } from "./fr/email/appointment-declined";
import { appointmentNoShowEmailTemplate as appointmentNoShowEmailTemplateFr } from "./fr/email/appointment-no-show";
import { appointmentRescheduledEmailTemplate as appointmentRescheduledEmailTemplateFr } from "./fr/email/appointment-rescheduled";
import { appointmentCanceledTextMessageTemplate as appointmentCanceledTextMessageTemplateFr } from "./fr/text-message/appointment-canceled";
import { appointmentConfirmedTextMessageTemplate as appointmentConfirmedTextMessageTemplateFr } from "./fr/text-message/appointment-confirmed";
import { appointmentCreatedTextMessageTemplate as appointmentCreatedTextMessageTemplateFr } from "./fr/text-message/appointment-created";
import { appointmentDeclinedTextMessageTemplate as appointmentDeclinedTextMessageTemplateFr } from "./fr/text-message/appointment-declined";
import { appointmentNoShowTextMessageTemplate as appointmentNoShowTextMessageTemplateFr } from "./fr/text-message/appointment-no-show";
import { appointmentRescheduledTextMessageTemplate as appointmentRescheduledTextMessageTemplateFr } from "./fr/text-message/appointment-rescheduled";
import { appointmentCanceledEmailTemplate as appointmentCanceledEmailTemplateUk } from "./uk/email/appointment-canceled";
import { appointmentConfirmedEmailTemplate as appointmentConfirmedEmailTemplateUk } from "./uk/email/appointment-confirmed";
import { appointmentCreatedEmailTemplate as appointmentCreatedEmailTemplateUk } from "./uk/email/appointment-created";
import { appointmentDeclinedEmailTemplate as appointmentDeclinedEmailTemplateUk } from "./uk/email/appointment-declined";
import { appointmentNoShowEmailTemplate as appointmentNoShowEmailTemplateUk } from "./uk/email/appointment-no-show";
import { appointmentRescheduledEmailTemplate as appointmentRescheduledEmailTemplateUk } from "./uk/email/appointment-rescheduled";
import { appointmentCanceledTextMessageTemplate as appointmentCanceledTextMessageTemplateUk } from "./uk/text-message/appointment-canceled";
import { appointmentConfirmedTextMessageTemplate as appointmentConfirmedTextMessageTemplateUk } from "./uk/text-message/appointment-confirmed";
import { appointmentCreatedTextMessageTemplate as appointmentCreatedTextMessageTemplateUk } from "./uk/text-message/appointment-created";
import { appointmentDeclinedTextMessageTemplate as appointmentDeclinedTextMessageTemplateUk } from "./uk/text-message/appointment-declined";
import { appointmentNoShowTextMessageTemplate as appointmentNoShowTextMessageTemplateUk } from "./uk/text-message/appointment-no-show";
import { appointmentRescheduledTextMessageTemplate as appointmentRescheduledTextMessageTemplateUk } from "./uk/text-message/appointment-rescheduled";

export const CustomerAppointmentUpdatesTemplates: TemplateTemplatesList = {
  "appointment-created-email": {
    en: appointmentCreatedEmailTemplateEn,
    fr: appointmentCreatedEmailTemplateFr,
    es: appointmentCreatedEmailTemplateEs,
    uk: appointmentCreatedEmailTemplateUk,
  },
  "appointment-confirmed-email": {
    en: appointmentConfirmedEmailTemplateEn,
    fr: appointmentConfirmedEmailTemplateFr,
    es: appointmentConfirmedEmailTemplateEs,
    uk: appointmentConfirmedEmailTemplateUk,
  },
  "appointment-declined-email": {
    en: appointmentDeclinedEmailTemplateEn,
    fr: appointmentDeclinedEmailTemplateFr,
    es: appointmentDeclinedEmailTemplateEs,
    uk: appointmentDeclinedEmailTemplateUk,
  },
  "appointment-canceled-email": {
    en: appointmentCanceledEmailTemplateEn,
    fr: appointmentCanceledEmailTemplateFr,
    es: appointmentCanceledEmailTemplateEs,
    uk: appointmentCanceledEmailTemplateUk,
  },
  "appointment-no-show-email": {
    en: appointmentNoShowEmailTemplateEn,
    fr: appointmentNoShowEmailTemplateFr,
    es: appointmentNoShowEmailTemplateEs,
    uk: appointmentNoShowEmailTemplateUk,
  },
  "appointment-rescheduled-email": {
    en: appointmentRescheduledEmailTemplateEn,
    fr: appointmentRescheduledEmailTemplateFr,
    es: appointmentRescheduledEmailTemplateEs,
    uk: appointmentRescheduledEmailTemplateUk,
  },
  "appointment-created-text-message": {
    en: appointmentCreatedTextMessageTemplateEn,
    fr: appointmentCreatedTextMessageTemplateFr,
    es: appointmentCreatedTextMessageTemplateEs,
    uk: appointmentCreatedTextMessageTemplateUk,
  },
  "appointment-confirmed-text-message": {
    en: appointmentConfirmedTextMessageTemplateEn,
    fr: appointmentConfirmedTextMessageTemplateFr,
    es: appointmentConfirmedTextMessageTemplateEs,
    uk: appointmentConfirmedTextMessageTemplateUk,
  },
  "appointment-declined-text-message": {
    en: appointmentDeclinedTextMessageTemplateEn,
    fr: appointmentDeclinedTextMessageTemplateFr,
    es: appointmentDeclinedTextMessageTemplateEs,
    uk: appointmentDeclinedTextMessageTemplateUk,
  },
  "appointment-canceled-text-message": {
    en: appointmentCanceledTextMessageTemplateEn,
    fr: appointmentCanceledTextMessageTemplateFr,
    es: appointmentCanceledTextMessageTemplateEs,
    uk: appointmentCanceledTextMessageTemplateUk,
  },
  "appointment-no-show-text-message": {
    en: appointmentNoShowTextMessageTemplateEn,
    fr: appointmentNoShowTextMessageTemplateFr,
    es: appointmentNoShowTextMessageTemplateEs,
    uk: appointmentNoShowTextMessageTemplateUk,
  },
  "appointment-rescheduled-text-message": {
    en: appointmentRescheduledTextMessageTemplateEn,
    fr: appointmentRescheduledTextMessageTemplateFr,
    es: appointmentRescheduledTextMessageTemplateEs,
    uk: appointmentRescheduledTextMessageTemplateUk,
  },
} as const;

export type BuiltInEmailTemplate = Extract<
  TemplatesTemplate,
  { type: "email" }
>;

export const customerAppointmentEmailBuiltinIdByEventKey: Record<
  AppointmentUpdateEventKey,
  string
> = {
  pending: "appointment-created-email",
  confirmed: "appointment-confirmed-email",
  declined: "appointment-declined-email",
  canceled: "appointment-canceled-email",
  noShow: "appointment-no-show-email",
  rescheduled: "appointment-rescheduled-email",
};

export function getCustomerAppointmentEmailTemplate(
  status: AppointmentUpdateEventKey,
  language: Language,
): BuiltInEmailTemplate {
  const id = customerAppointmentEmailBuiltinIdByEventKey[status];
  const byLang = CustomerAppointmentUpdatesTemplates[id];

  return (resolveLanguageFromMap(byLang, language) ??
    byLang.en!) as BuiltInEmailTemplate;
}
