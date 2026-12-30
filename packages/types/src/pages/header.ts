import * as z from "zod";
import {
  buttonMenuItemSchema,
  menuItemsWithSubMenuSchema,
} from "../configuration/styling/menu-item";
import {
  zThemeColorWithCurrentColor,
  zThemeColorWithTransparentAndCurrentColor,
} from "../configuration/styling/styling";
import { WithDatabaseId, WithOrganizationId } from "../database";
import { asOptionalField, Prettify, zAssetName } from "../utils";

export const pageHeaderCollapsedMenuBehavior = [
  "drawer",
  "dropdown",
  "expand",
  "more",
] as const;

export const pageHeaderPositionType = ["static", "sticky", "fixed"] as const;
export type PageHeaderPosition = (typeof pageHeaderPositionType)[number];

export const pageHeaderBorderRadius = [
  "none",
  "sm",
  "default",
  "md",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "full",
] as const;

export const pageHeaderLogoSize = [
  "xsmall",
  "small",
  "medium",
  "large",
  "x-large",
] as const;

export type PageHeaderLogoSize = (typeof pageHeaderLogoSize)[number];

export const pageHeaderLogoNameFontSize = [
  "xsmall",
  "small",
  "medium",
  "large",
  "x-large",
] as const;

export type PageHeaderLogoNameFontSize =
  (typeof pageHeaderLogoNameFontSize)[number];

export const pageHeaderLogoNameFontWeight = [
  "light",
  "regular",
  "medium",
  "semibold",
  "bold",
] as const;

export type PageHeaderLogoNameFontWeight =
  (typeof pageHeaderLogoNameFontWeight)[number];

/** System color, transparent, or custom HSL `"H S% L%"`. */
export const zPageHeaderBackgroundColor =
  zThemeColorWithTransparentAndCurrentColor;

/** System color or custom HSL `"H S% L%"` (no transparent). */
export const zPageHeaderTextColor = zThemeColorWithCurrentColor;

const zHeaderLogo = asOptionalField(zAssetName).nullable();

const headerWidthValue = z
  .object({
    value: z
      .number()
      .min(0)
      .max(10000)
      .optional()
      .describe("Width value; percentages are limited to 100."),
    unit: z
      .enum(["px", "%"])
      .describe("Width unit: pixels or percent of the viewport."),
  })
  .refine(
    (width) =>
      width.unit !== "%" || width.value === undefined || width.value <= 100,
    {
      message: "Percentage must be between 0 and 100",
    },
  );

const headerWidthSchema = z.object({
  base: headerWidthValue
    .optional()
    .describe("Width below the xl breakpoint; desktop starts at 1024px."),
  xl: headerWidthValue
    .optional()
    .describe(
      "Desktop width at viewport widths of 1280px and above; inherits base when omitted.",
    ),
});

const headerMenuButtonStyleSchema = buttonMenuItemSchema.pick({
  variant: true,
  size: true,
  textColor: true,
  className: true,
});

const headerMenuButtonSchema = headerMenuButtonStyleSchema.extend({
  scrolled: headerMenuButtonStyleSchema
    .optional()
    .describe("Menu button appearance overrides when scrolled."),
  mobile: headerMenuButtonStyleSchema
    .extend({
      scrolled: headerMenuButtonStyleSchema
        .optional()
        .describe("Mobile menu button appearance overrides when scrolled."),
    })
    .optional()
    .describe("Mobile menu button appearance overrides."),
});

const pageHeaderScrolledStyleSchema = z.object({
  borderRadius: z
    .enum(pageHeaderBorderRadius)
    .optional()
    .describe("Corner radius override; none removes rounding."),
  width: headerWidthSchema
    .optional()
    .describe("Custom outer width override for fixed or sticky headers."),
  topOffset: z
    .number()
    .min(0)
    .optional()
    .describe("Distance in pixels from the top of the viewport."),
  backgroundColor: zPageHeaderBackgroundColor.optional().nullable(),
  textColor: zPageHeaderTextColor.optional().nullable(),
  hideName: z.coerce.boolean<boolean>().optional(),
  showLogo: z.coerce.boolean<boolean>().optional(),
  logo: zHeaderLogo,
  logoSize: z.enum(pageHeaderLogoSize).optional().nullable(),
  logoNameFontSize: z.enum(pageHeaderLogoNameFontSize).optional().nullable(),
  logoNameFontWeight: z
    .enum(pageHeaderLogoNameFontWeight)
    .optional()
    .nullable(),
  customLogoText: asOptionalField(z.union([z.string(), z.array(z.any())])),
  shadow: z.coerce.boolean<boolean>().optional().nullable(),
  backdropBlur: z.coerce.boolean<boolean>().optional(),
});

export type PageHeaderScrolledStyle = z.infer<
  typeof pageHeaderScrolledStyleSchema
>;

const pageHeaderMobileAppearanceSchema = pageHeaderScrolledStyleSchema.extend({
  width: z
    .object({
      base: headerWidthValue.optional().describe("Mobile outer width."),
    })
    .optional()
    .describe("Custom mobile outer width override."),
});

const pageHeaderMobileStyleSchema = pageHeaderMobileAppearanceSchema.extend({
  scrolled: pageHeaderMobileAppearanceSchema
    .optional()
    .describe("Mobile appearance overrides when scrolled."),
});

export const pageHeaderSchema = z.object({
  name: z
    .string("validation.page.headers.name.required")
    .min(2, "validation.page.headers.name.min")
    .max(256, "validation.page.headers.name.max"),
  menu: menuItemsWithSubMenuSchema.describe(
    "Header navigation items; replacing this array replaces the entire menu.",
  ),
  position: z
    .enum(pageHeaderPositionType)
    .optional()
    .describe("Static, sticky, or fixed positioning."),
  backgroundColor: zPageHeaderBackgroundColor.optional().nullable(),
  textColor: zPageHeaderTextColor.optional().nullable(),
  hideName: z.coerce
    .boolean<boolean>()
    .optional()
    .describe("Hide the name displayed beside the logo."),
  showLogo: z.coerce
    .boolean<boolean>()
    .default(false)
    .optional()
    .describe("Show the logo image."),
  logo: zHeaderLogo.describe("Logo asset identifier; use an existing asset."),
  logoSize: z.enum(pageHeaderLogoSize).optional(),
  logoNameFontSize: z.enum(pageHeaderLogoNameFontSize).optional(),
  logoNameFontWeight: z.enum(pageHeaderLogoNameFontWeight).optional(),
  customLogoText: asOptionalField(
    z.union([z.string(), z.array(z.any())]),
  ).describe("Custom text displayed in place of the default logo name."),
  sticky: z.coerce
    .boolean<boolean>()
    .default(false)
    .optional()
    .describe("Legacy sticky flag; position takes precedence."),
  backdropBlur: z.coerce
    .boolean<boolean>()
    .optional()
    .describe("Blur content behind the header."),
  shadow: z.coerce
    .boolean<boolean>()
    .optional()
    .nullable()
    .describe("Show a shadow beneath the header."),
  fullWidthContent: z.coerce
    .boolean<boolean>()
    .optional()
    .describe(
      "Make the inner header content span its available width instead of the page container.",
    ),
  collapseMenuOnOverflow: z
    .boolean()
    .optional()
    .describe("Collapse desktop navigation when menu items do not fit."),
  collapsedMenuBehavior: z
    .enum(pageHeaderCollapsedMenuBehavior)
    .optional()
    .describe(
      "Collapsed desktop menu presentation: drawer, dropdown, expand, or more.",
    ),
  useCustomMenuButton: z
    .boolean()
    .optional()
    .describe("Use the custom menu button appearance settings."),
  menuButton: headerMenuButtonSchema
    .optional()
    .describe("Menu button appearance and scrolled or mobile overrides."),
  useCustomWidth: z
    .boolean()
    .optional()
    .describe("Enable custom outer width for fixed or sticky headers."),
  borderRadius: z
    .enum(pageHeaderBorderRadius)
    .optional()
    .describe("Outer header corner radius; none removes rounding."),
  width: headerWidthSchema
    .optional()
    .describe("Custom outer header widths, enabled by useCustomWidth."),
  topOffset: z
    .number()
    .min(0)
    .optional()
    .describe("Fixed or sticky header offset from the top, in pixels."),
  allowContentAbove: z.coerce
    .boolean<boolean>()
    .optional()
    .describe("Allow page content to appear above the header."),
  scrolled: pageHeaderScrolledStyleSchema
    .optional()
    .describe(
      "Appearance overrides when fixed header is scrolled or sticky header is stuck.",
    ),
  mobile: pageHeaderMobileStyleSchema
    .optional()
    .describe(
      "Mobile appearance overrides, including separate scrolled overrides.",
    ),
});

export const pageHeaderResponseSchema = z.looseObject({
  ...pageHeaderSchema.shape,
  _id: z.string(),
  organizationId: z.string(),
  updatedAt: z.date(),
});

export const pageHeaderListResponseSchema = pageHeaderResponseSchema
  .omit({ menu: true })
  .extend({ usedCount: z.number().int() });

export const getPageHeaderSchemaWithUniqueNameCheck = (
  uniqueNameCheckFn: (name: string, id?: string) => Promise<boolean>,
  message: string,
) => {
  return z.object({
    ...pageHeaderSchema.shape,
    name: pageHeaderSchema.shape.name.refine(
      async (name) => {
        if (!name) return true;

        return uniqueNameCheckFn(name);
      },
      { message },
    ),
  });
};

export type PageHeaderUpdateModel = z.infer<typeof pageHeaderSchema>;

export type PageHeader = Prettify<
  WithOrganizationId<WithDatabaseId<PageHeaderUpdateModel>> & {
    updatedAt: Date;
  }
>;

export type PageHeaderListModel = Omit<PageHeader, "menu"> & {
  usedCount: number;
};

export const resolvePageHeaderPosition = (
  config: Pick<PageHeaderUpdateModel, "position" | "sticky">,
): PageHeaderPosition =>
  config.position ?? (config.sticky ? "sticky" : "static");
