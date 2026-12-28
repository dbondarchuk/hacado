import type { ConnectedAppData } from "./connected-app.data";

export type TemplateArgumentsContext = {
  mode: "send" | "preview";
  websiteUrl: string;
  customerId?: string;
  appointmentId?: string;
  event?: string;
};

/**
 * Values are exposed under apps[connectedAppId] to template recipients.
 * Providers must validate the context and return only data safe for that recipient.
 */
export interface ITemplateArgumentsProvider {
  getTemplateArguments(
    app: ConnectedAppData,
    context: TemplateArgumentsContext,
  ): Promise<Record<string, unknown>>;
}
