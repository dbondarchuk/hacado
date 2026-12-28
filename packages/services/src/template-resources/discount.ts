import { templateResourceDefinitions } from "@hacado/utils/template-resources";
import { resolveDiscountTemplateResource } from "./discount-resolution";
import type { TemplateResourceProvider } from "./index";

/** The discount provider owns all discount-specific resolution. */
export const discountTemplateResourceProvider: TemplateResourceProvider = {
  definition: templateResourceDefinitions.find(
    (item) => item.provider === "core:discount",
  )!,
  async resolve({ services, user, customerId }, id) {
    const discount = await resolveDiscountTemplateResource(
      services,
      user,
      id,
      customerId,
    );

    return {
      arguments: { discountOffer: discount.arguments },
      version: discount.version,
    };
  },
  async describeInsightMaterial({ services }, id) {
    const discount = await services.catalogService.getDiscount(id);
    if (!discount) throw new Error("The discount is no longer available");

    return {
      editHref: `/dashboard/catalog/discounts/${id}`,
      summary: discount.name,
      data: { codes: discount.codes },
    };
  },
};
