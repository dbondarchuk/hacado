import type { IServicesContainer } from "@hacado/types/services";

export async function previewPreparedGiftCard(
  value: unknown,
  services: IServicesContainer,
) {
  const { designSchemaBase } = await import("../models/design");

  const { renderGiftCard } = await import("../designer/lib/render/render");

  const design = designSchemaBase.parse(value);
  return renderGiftCard({
    design: design.design,
    format: "png",
    fields: await preparedGiftCardDemoFields(services),
  });
}

export async function preparedGiftCardDemoFields(services: IServicesContainer) {
  const { demoPurchasedGiftCard } = await import("../demo-arguments");

  const { formatAmountWithCurrency } = await import("@hacado/utils/currency");
  const { DateTime } = await import("luxon");
  const { general, brand } =
    await services.configurationService.getConfigurations("general", "brand");

  return {
    amount: formatAmountWithCurrency(
      demoPurchasedGiftCard.amountPurchased,
      brand.language,
      general.currency,
    ),
    code: demoPurchasedGiftCard.giftCardCode,
    to: demoPurchasedGiftCard.toName,
    from: general.name,
    message: demoPurchasedGiftCard.message,
    expiresAt: DateTime.now().setZone(general.timeZone).plus({ years: 1 }),
  };
}

export async function resolvePreparedGiftCardImages(
  data: Record<string, unknown>,
  services: IServicesContainer,
  websiteUrl: string,
) {
  const { designSchemaBase } = await import("../models/design");

  const { giftCardAiProposalSchema } = await import("../ai/schema");

  const { resolveGiftCardProposalImages } = await import(
    "../ai/resolve-proposal-images"
  );

  const payload = designSchemaBase.parse(data.design);
  const proposal = giftCardAiProposalSchema.parse({
    design: payload.design,
    imageQueries: data.imageQueries,
    canvasBackgroundImageQuery: data.canvasBackgroundImageQuery,
  });

  const design = await resolveGiftCardProposalImages(
    proposal,
    websiteUrl,
    async (query) => {
      const result = await services.stockMediaProvider.searchImages({
        query,
        count: 1,
      });

      return result.items[0]?.url;
    },
  );

  return { ...data, design: { ...payload, design } };
}
