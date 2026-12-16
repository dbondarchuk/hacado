import { getServicesContainer } from "@/app/utils";
import { buildDemoTemplateArguments as buildSharedDemoArguments } from "@hacado/avo-runtime/demo-arguments";

export async function buildDemoTemplateArguments(
  options?: Parameters<typeof buildSharedDemoArguments>[1],
): Promise<Record<string, unknown>> {
  return buildSharedDemoArguments(await getServicesContainer(), options);
}
