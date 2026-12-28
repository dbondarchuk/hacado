import type { TemplateResourceDefinition } from "../communication";
import type { ConnectedAppData } from "./connected-app.data";

/** App resources must validate both the selected resource and the communication target. */
export type TemplateResourceTarget = {
  customerId: string;
  appointmentId?: string;
};

export interface ITemplateResourceProvider {
  getTemplateResourceDefinitions(
    app: ConnectedAppData,
    target: TemplateResourceTarget,
  ): Promise<TemplateResourceDefinition[]>;
  listTemplateResourceOptions(
    app: ConnectedAppData,
    asset: string,
    target: TemplateResourceTarget,
    query: { search?: string; page: number; limit: number },
  ): Promise<{ items: Array<{ id: string; label: string }>; hasMore: boolean }>;
  resolveTemplateResource(
    app: ConnectedAppData,
    asset: string,
    id: string,
    target: TemplateResourceTarget,
  ): Promise<{ arguments: Record<string, unknown>; version: string } | null>;
}
