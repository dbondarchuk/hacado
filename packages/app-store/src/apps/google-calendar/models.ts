import { ConnectedOauthAppTokens } from "@hacado/types/apps";
import { zNonEmptyString } from "@hacado/types/utils";
import * as z from "zod";

export const googleCalendarConfigurationSchema = z.object({
  calendar: z
    .object({
      id: z.string(),
      name: z.string(),
    })
    .optional(),
});

export type GoogleCalendarConfiguration = ConnectedOauthAppTokens &
  z.infer<typeof googleCalendarConfigurationSchema>;

export const calendarListItemSchema = z.object({
  id: zNonEmptyString(),
  name: zNonEmptyString(),
});

export type CalendarListItem = z.infer<typeof calendarListItemSchema>;

export const setCalendarRequestSchema = z.object({
  calendar: calendarListItemSchema,
});

export type SetCalendarRequest = z.infer<typeof setCalendarRequestSchema>;
