import { ConnectedOauthAppTokens } from "@hacado/types/apps";
import { zNonEmptyString } from "@hacado/types/utils";
import * as z from "zod";

export const googleAnalyticsConfigurationSchema = z.object({
  propertyId: z.string().optional(),
  propertyName: z.string().optional(),
  streamId: z.string().optional(),
  streamName: z.string().optional(),
  measurementId: z.string().optional(),
  /** Encrypted Measurement Protocol API secret. */
  apiSecret: z.string().optional(),
});

export type GoogleAnalyticsConfiguration = ConnectedOauthAppTokens &
  z.infer<typeof googleAnalyticsConfigurationSchema>;

export const dataStreamListItemSchema = z.object({
  propertyId: zNonEmptyString(),
  propertyName: zNonEmptyString(),
  streamId: zNonEmptyString(),
  streamName: zNonEmptyString(),
  measurementId: zNonEmptyString(),
});

export type DataStreamListItem = z.infer<typeof dataStreamListItemSchema>;

export const setDataStreamRequestSchema = z.object({
  stream: dataStreamListItemSchema,
});

export type SetDataStreamRequest = z.infer<typeof setDataStreamRequestSchema>;
