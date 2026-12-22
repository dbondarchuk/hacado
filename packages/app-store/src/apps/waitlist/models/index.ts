import type { ConnectedAppStatusWithText } from "@hacado/types/apps";

export * from "./app";
export * from "./waitlist";
export * from "./waitlist-offer";

export type { CustomerWaitlistTextOffer } from "../customer-waitlist-text";
export type WaitlistSuggestedSlotsResponse = Record<string, string[]>;
export type WaitlistConfigurationResponse = ConnectedAppStatusWithText;
