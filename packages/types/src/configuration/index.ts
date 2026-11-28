import * as z from "zod";
import { WithOrganizationId } from "../database";
import {
  DefaultAppsConfiguration,
  defaultAppsConfigurationSchema,
} from "./apps";
import { BookingConfiguration, bookingConfigurationSchema } from "./booking";
import { BrandConfiguration, brandConfigurationSchema } from "./brand";
import {
  CustomerAuthConfiguration,
  customerAuthConfigurationSchema,
} from "./customer-auth";
import { GeneralConfiguration, generalConfigurationSchema } from "./general";
import { ScheduleConfiguration, scheduleConfigurationSchema } from "./schedule";
import { SocialConfiguration, socialConfigurationSchema } from "./social";
import { StylingConfiguration, stylingConfigurationSchema } from "./styling";
import {
  TextMessagingConfiguration,
  textMessagingConfigurationSchema,
} from "./text-messaging";

export * from "./apps";
export * from "./booking";
export * from "./brand";
export * from "./customer-auth";
export * from "./general";
export * from "./resources";
export * from "./schedule";
export * from "./social";
export * from "./styling";
export * from "./text-messaging";

export type Configuration = {
  general: GeneralConfiguration;
  brand: BrandConfiguration;
  social: SocialConfiguration;
  booking: BookingConfiguration;
  customerAuth: CustomerAuthConfiguration;
  defaultApps: DefaultAppsConfiguration;
  styling: StylingConfiguration;
  schedule: ScheduleConfiguration;
  textMessaging: TextMessagingConfiguration;
};

export type ConfigurationKey = keyof Configuration;

export type ConfigurationOption<T extends ConfigurationKey> = {
  key: T;
  value: Configuration[T];
};

export type ConfigurationOptionWithOrganizationId<T extends ConfigurationKey> =
  WithOrganizationId<ConfigurationOption<T>>;

export const configurationSchemaMap: Record<
  ConfigurationKey,
  z.ZodSchema<Configuration[ConfigurationKey]>
> = {
  general: generalConfigurationSchema,
  brand: brandConfigurationSchema,
  social: socialConfigurationSchema,
  booking: bookingConfigurationSchema,
  customerAuth: customerAuthConfigurationSchema,
  defaultApps: defaultAppsConfigurationSchema,
  styling: stylingConfigurationSchema,
  schedule: scheduleConfigurationSchema,
  textMessaging: textMessagingConfigurationSchema,
};

/**
 * Admin dashboard href for a configuration area.
 * Config keys do not always match URL segments (e.g. booking → appointments).
 */
export const configurationSettingsHrefMap: Record<ConfigurationKey, string> = {
  general: "/dashboard/settings/brand?activeTab=general",
  brand: "/dashboard/settings/brand",
  social: "/dashboard/settings/brand?activeTab=social",
  booking: "/dashboard/settings/appointments",
  customerAuth: "/dashboard/settings/customer-access",
  defaultApps: "/dashboard/settings/appointments",
  styling: "/dashboard/settings/brand#settings-styling",
  schedule: "/dashboard/settings/schedule",
  textMessaging: "/dashboard/settings/text-messaging",
};

export function getConfigurationSettingsHref(
  settingsArea: ConfigurationKey,
): string {
  return configurationSettingsHrefMap[settingsArea];
}
