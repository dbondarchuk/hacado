import { deserializeMarkdown } from "@hacado/rte/markdown";
import type { IServicesContainer } from "@hacado/types/services";
import { loadLayoutTemplateServicesCore } from "./layout-template-services-core";

export function loadLayoutTemplateServices(services: IServicesContainer) {
  return loadLayoutTemplateServicesCore(services, deserializeMarkdown);
}
