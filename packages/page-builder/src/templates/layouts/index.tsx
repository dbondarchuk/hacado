import type {
  LayoutTemplateContext,
  LayoutTemplateDefinition,
  LayoutTemplateService,
  TemplatesConfiguration,
} from "@hacado/builder/types";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { LayoutTemplate } from "lucide-react";
import { layoutTemplatePreviewPath } from "../preview-manifest";
import { businessCopyTranslator } from "./business-copy";
import { matchServiceImage } from "./media";
import { WEBSITE_PACK_IDS, WEBSITE_PACKS } from "./registry";
import {
  composeAbout,
  composeBooking,
  composeHome,
  composeService,
  composeTerms,
} from "./sections";
import { getPackSuggestedStyling } from "./theme";
import type {
  PageLayoutKind,
  WebsitePackDefinition,
  WebsitePackId,
} from "./types";

export * from "./catalog-paths";
export { legalDocumentBlocks, legalFooterLink } from "./legal-document";
export * from "./media";
export * from "./registry";
export {
  composeAbout,
  composeBooking,
  composeHome,
  composeService,
  composeTerms,
  resolveServices,
} from "./sections";

export * from "./theme";
export * from "./types";

const LAYOUT_KINDS: PageLayoutKind[] = [
  "home",
  "booking",
  "service",
  "about",
  "terms",
];

function composeForKind(
  pack: WebsitePackDefinition,
  layoutKind: PageLayoutKind,
  t: I18nFn<undefined, undefined>,
  ctx?: LayoutTemplateContext,
  selectedService?: LayoutTemplateService,
) {
  const pageT = businessCopyTranslator(
    t,
    pack.id,
    ctx?.businessName,
    ctx?.businessDescription,
  );

  switch (layoutKind) {
    case "home":
      return composeHome(pack, pageT, ctx);
    case "booking":
      return composeBooking(pack, pageT, ctx);
    case "service": {
      const selected = selectedService
        ? {
            ...selectedService,
            imageUrl:
              selectedService.imageUrl ||
              matchServiceImage(pack.id, selectedService.name),
          }
        : undefined;

      return composeService(pack, pageT, ctx, selected);
    }
    case "about":
      return composeAbout(pack, pageT, ctx);
    case "terms":
      return composeTerms(pack, pageT, ctx);
  }
}

function layoutTemplateKey(packId: WebsitePackId, layoutKind: PageLayoutKind) {
  return `Layout_${packId}_${layoutKind}`;
}

function buildLayoutTemplate(
  pack: WebsitePackDefinition,
  layoutKind: PageLayoutKind,
): LayoutTemplateDefinition {
  return {
    kind: "layout",
    layoutKind,
    packId: pack.id,
    suggestedStyles: getPackSuggestedStyling(pack.id),
    allowedBuilderTypes: ["page"],
    displayName:
      `builder.pageBuilder.pageTemplates.layouts.${pack.id}.${layoutKind}` as BaseAllKeys,
    category: pack.category,
    icon: <LayoutTemplate />,
    previewImage: layoutTemplatePreviewPath(`${pack.id}-${layoutKind}.png`),
    getBlocks: (t, ctx) => composeForKind(pack, layoutKind, t, ctx),
  };
}

export const layoutEditorTemplates: TemplatesConfiguration = Object.fromEntries(
  WEBSITE_PACK_IDS.flatMap((packId) => {
    const pack = WEBSITE_PACKS[packId];
    return LAYOUT_KINDS.map((layoutKind) => [
      layoutTemplateKey(packId, layoutKind),
      buildLayoutTemplate(pack, layoutKind),
    ]);
  }),
);

export function getLayoutTemplateKey(
  packId: WebsitePackId,
  layoutKind: PageLayoutKind,
) {
  return layoutTemplateKey(packId, layoutKind);
}

export function getPackLayoutBlocks(
  packId: WebsitePackId,
  layoutKind: PageLayoutKind,
  t: I18nFn<undefined, undefined>,
  ctx?: LayoutTemplateContext,
  selectedService?: LayoutTemplateService,
) {
  return composeForKind(
    WEBSITE_PACKS[packId],
    layoutKind,
    t,
    ctx,
    selectedService,
  );
}
