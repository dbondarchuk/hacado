import type * as z from "zod";
import { getStylesSchema } from "./schema-utils";
import { backgroundBlendModeStyleDefinition as backgroundBlendModeStyle } from "./styles/background/background-blend-mode.definition";
import { backgroundClipStyleDefinition as backgroundClipStyle } from "./styles/background/background-clip.definition";
import { backgroundColorOpacityStyleDefinition as backgroundColorOpacityStyle } from "./styles/background/background-color-opacity.definition";
import { backgroundColorStyleDefinition as backgroundColorStyle } from "./styles/background/background-color.definition";
import { backgroundImageStyleDefinition as backgroundImageStyle } from "./styles/background/background-image.definition";
import { backgroundPositionStyleDefinition as backgroundPositionStyle } from "./styles/background/background-position.definition";
import { backgroundRepeatStyleDefinition as backgroundRepeatStyle } from "./styles/background/background-repeat.definition";
import { backgroundSizeStyleDefinition as backgroundSizeStyle } from "./styles/background/background-size.definition";
import { backgroundVideoStyleDefinition as backgroundVideoStyle } from "./styles/background/background-video.definition";
import { borderColorStyleDefinition as borderColorStyle } from "./styles/border/border-color.definition";
import { borderRadiusStyleDefinition as borderRadiusStyle } from "./styles/border/border-radius.definition";
import { borderStyleStyleDefinition as borderStyleStyle } from "./styles/border/border-style.definition";
import { borderWidthStyleDefinition as borderWidthStyle } from "./styles/border/border-width.definition";
import { animationStyleDefinition as animationStyle } from "./styles/effects/animation/index.definition";
import { backdropFilterStyleDefinition as backdropFilterStyle } from "./styles/effects/backdrop-filter.definition";
import { boxShadowStyleDefinition as boxShadowStyle } from "./styles/effects/box-shadow.definition";
import { cursorStyleDefinition as cursorStyle } from "./styles/effects/cursor.definition";
import { filterStyleDefinition as filterStyle } from "./styles/effects/filter/index.definition";
import { hideStyleDefinition as hideStyle } from "./styles/effects/hide.definition";
import { opacityStyleDefinition as opacityStyle } from "./styles/effects/opacity.definition";
import { overflowStyleDefinition as overflowStyle } from "./styles/effects/overflow.definition";
import { pointerEventsStyleDefinition as pointerEventsStyle } from "./styles/effects/pointer-events.definition";
import { transformOriginStyleDefinition as transformOriginStyle } from "./styles/effects/transform-origin.definition";
import { transformStyleDefinition as transformStyle } from "./styles/effects/transform/index.definition";
import { transitionStyleDefinition as transitionStyle } from "./styles/effects/transition/index.definition";
import { userSelectStyleDefinition as userSelectStyle } from "./styles/effects/user-select.definition";
import { zIndexStyleDefinition as zIndexStyle } from "./styles/effects/z-index.definition";
import { zoomStyleDefinition as zoomStyle } from "./styles/effects/zoom.definition";
import { alignContentStyleDefinition as alignContentStyle } from "./styles/layout/align-content.definition";
import { alignItemsStyleDefinition as alignItemsStyle } from "./styles/layout/align-items.definition";
import { alignSelfStyleDefinition as alignSelfStyle } from "./styles/layout/align-self.definition";
import { aspectRatioStyleDefinition as aspectRatioStyle } from "./styles/layout/aspect-ratio.definition";
import { displayStyleDefinition as displayStyle } from "./styles/layout/display.definition";
import { fillStyleDefinition as fillStyle } from "./styles/layout/fill.definition";
import { flexBasisStyleDefinition as flexBasisStyle } from "./styles/layout/flex-basis.definition";
import { flexDirectionStyleDefinition as flexDirectionStyle } from "./styles/layout/flex-direction.definition";
import { flexGrowStyleDefinition as flexGrowStyle } from "./styles/layout/flex-grow.definition";
import { flexShrinkStyleDefinition as flexShrinkStyle } from "./styles/layout/flex-shrink.definition";
import { flexWrapStyleDefinition as flexWrapStyle } from "./styles/layout/flex-wrap.definition";
import { gridAutoFlowStyleDefinition as gridAutoFlowStyle } from "./styles/layout/grid-auto-flow.definition";
import {
  gridColumnEndStyleDefinition as gridColumnEndStyle,
  gridColumnStartStyleDefinition as gridColumnStartStyle,
  gridRowEndStyleDefinition as gridRowEndStyle,
  gridRowStartStyleDefinition as gridRowStartStyle,
} from "./styles/layout/grid-placement.definition";
import { gridTemplateColumnsStyleDefinition as gridTemplateColumnsStyle } from "./styles/layout/grid-template-columns.definition";
import { gridTemplateRowsStyleDefinition as gridTemplateRowsStyle } from "./styles/layout/grid-template-rows.definition";
import { heightStyleDefinition as heightStyle } from "./styles/layout/height.definition";
import { insetStyleDefinition as insetStyle } from "./styles/layout/inset.definition";
import { justifyContentStyleDefinition as justifyContentStyle } from "./styles/layout/justify-content.definition";
import { justifyItemsStyleDefinition as justifyItemsStyle } from "./styles/layout/justify-items.definition";
import { justifySelfStyleDefinition as justifySelfStyle } from "./styles/layout/justify-self.definition";
import { maxHeightStyleDefinition as maxHeightStyle } from "./styles/layout/max-height.definition";
import { maxWidthStyleDefinition as maxWidthStyle } from "./styles/layout/max-width.definition";
import { minHeightStyleDefinition as minHeightStyle } from "./styles/layout/min-height.definition";
import { minWidthStyleDefinition as minWidthStyle } from "./styles/layout/min-width.definition";
import { objectFitStyleDefinition as objectFitStyle } from "./styles/layout/object-fit.definition";
import { objectPositionStyleDefinition as objectPositionStyle } from "./styles/layout/object-position.definition";
import { orderStyleDefinition as orderStyle } from "./styles/layout/order.definition";
import { positionStyleDefinition as positionStyle } from "./styles/layout/position.definition";
import { verticalAlignStyleDefinition as verticalAlignStyle } from "./styles/layout/vertical-align.definition";
import { widthStyleDefinition as widthStyle } from "./styles/layout/width.definition";
import { contentStyleDefinition as contentStyle } from "./styles/misc/content.definition";
import { customCssStyleDefinition as customCssStyle } from "./styles/misc/customCss.definition";
import { gapStyleDefinition as gapStyle } from "./styles/spacing/gap.definition";
import { marginStyleDefinition as marginStyle } from "./styles/spacing/margin.definition";
import { paddingStyleDefinition as paddingStyle } from "./styles/spacing/padding.definition";
import { colorStyleDefinition as colorStyle } from "./styles/typography/color.definition";
import { fontFamilyStyleDefinition as fontFamilyStyle } from "./styles/typography/font-family.definition";
import { fontSizeStyleDefinition as fontSizeStyle } from "./styles/typography/font-size.definition";
import { fontStyleStyleDefinition as fontStyleStyle } from "./styles/typography/font-style.definition";
import { fontWeightStyleDefinition as fontWeightStyle } from "./styles/typography/font-weight.definition";
import { letterSpacingStyleDefinition as letterSpacingStyle } from "./styles/typography/letter-spacing.definition";
import { lineHeightStyleDefinition as lineHeightStyle } from "./styles/typography/line-height.definition";
import { overflowWrapStyleDefinition as overflowWrapStyle } from "./styles/typography/overflow-wrap.definition";
import { textAlignStyleDefinition as textAlignStyle } from "./styles/typography/text-align.definition";
import { textDecorationStyleDefinition as textDecorationStyle } from "./styles/typography/text-decoration.definition";
import { textOverflowStyleDefinition as textOverflowStyle } from "./styles/typography/text-overflow.definition";
import { textShadowStyleDefinition as textShadowStyle } from "./styles/typography/text-shadow.definition";
import { textTransformStyleDefinition as textTransformStyle } from "./styles/typography/text-transform.definition";
import { whiteSpaceStyleDefinition as whiteSpaceStyle } from "./styles/typography/white-space.definition";
import { wordBreakStyleDefinition as wordBreakStyle } from "./styles/typography/word-break.definition";
import { wordSpacingStyleDefinition as wordSpacingStyle } from "./styles/typography/word-spacing.definition";
export {
  alignContentStyle,
  alignItemsStyle,
  alignSelfStyle,
  animationStyle,
  aspectRatioStyle,
  backdropFilterStyle,
  backgroundBlendModeStyle,
  backgroundClipStyle,
  backgroundColorOpacityStyle,
  backgroundColorStyle,
  backgroundImageStyle,
  backgroundPositionStyle,
  backgroundRepeatStyle,
  backgroundSizeStyle,
  backgroundVideoStyle,
  borderColorStyle,
  borderRadiusStyle,
  borderStyleStyle,
  borderWidthStyle,
  boxShadowStyle,
  colorStyle,
  contentStyle,
  cursorStyle,
  customCssStyle,
  displayStyle,
  fillStyle,
  filterStyle,
  flexBasisStyle,
  flexDirectionStyle,
  flexGrowStyle,
  flexShrinkStyle,
  flexWrapStyle,
  fontFamilyStyle,
  fontSizeStyle,
  fontStyleStyle,
  fontWeightStyle,
  gapStyle,
  gridAutoFlowStyle,
  gridTemplateColumnsStyle,
  gridTemplateRowsStyle,
  heightStyle,
  hideStyle,
  insetStyle,
  justifyContentStyle,
  justifyItemsStyle,
  justifySelfStyle,
  letterSpacingStyle,
  lineHeightStyle,
  marginStyle,
  maxHeightStyle,
  maxWidthStyle,
  minHeightStyle,
  minWidthStyle,
  objectFitStyle,
  objectPositionStyle,
  opacityStyle,
  orderStyle,
  overflowStyle,
  overflowWrapStyle,
  paddingStyle,
  pointerEventsStyle,
  positionStyle,
  textAlignStyle,
  textDecorationStyle,
  textOverflowStyle,
  textShadowStyle,
  textTransformStyle,
  transformOriginStyle,
  transformStyle,
  transitionStyle,
  userSelectStyle,
  verticalAlignStyle,
  whiteSpaceStyle,
  widthStyle,
  wordBreakStyle,
  wordSpacingStyle,
  zIndexStyle,
  zoomStyle,
};

export const allStyles = [
  backgroundBlendModeStyle,
  backgroundClipStyle,
  backgroundColorStyle,
  backgroundColorOpacityStyle,
  backgroundImageStyle,
  backgroundPositionStyle,
  backgroundRepeatStyle,
  backgroundSizeStyle,
  borderColorStyle,
  borderRadiusStyle,
  borderStyleStyle,
  borderWidthStyle,
  animationStyle,
  backdropFilterStyle,
  boxShadowStyle,
  cursorStyle,
  hideStyle,
  opacityStyle,
  overflowStyle,
  pointerEventsStyle,
  userSelectStyle,
  zIndexStyle,
  transformStyle,
  transformOriginStyle,
  transitionStyle,
  filterStyle,
  zoomStyle,
  displayStyle,
  heightStyle,
  positionStyle,
  insetStyle,
  widthStyle,
  minWidthStyle,
  maxWidthStyle,
  minHeightStyle,
  maxHeightStyle,
  flexDirectionStyle,
  justifyContentStyle,
  justifyItemsStyle,
  justifySelfStyle,
  alignItemsStyle,
  alignSelfStyle,
  alignContentStyle,
  orderStyle,
  flexWrapStyle,
  flexBasisStyle,
  flexGrowStyle,
  flexShrinkStyle,
  gridTemplateColumnsStyle,
  gridTemplateRowsStyle,
  gridAutoFlowStyle,
  gridColumnStartStyle,
  gridColumnEndStyle,
  gridRowStartStyle,
  gridRowEndStyle,
  verticalAlignStyle,
  aspectRatioStyle,
  marginStyle,
  paddingStyle,
  gapStyle,
  colorStyle,
  fontFamilyStyle,
  fontSizeStyle,
  fontStyleStyle,
  fontWeightStyle,
  letterSpacingStyle,
  lineHeightStyle,
  textAlignStyle,
  textDecorationStyle,
  textOverflowStyle,
  textShadowStyle,
  textTransformStyle,
  whiteSpaceStyle,
  wordBreakStyle,
  overflowWrapStyle,
  wordSpacingStyle,
  contentStyle,
  customCssStyle,
] as const;

type CatalogStyle = (typeof allStyles)[number];
export type AllStylesNames = CatalogStyle["name"];
export type AllStylesSchemas = {
  [S in CatalogStyle as S["name"]]: S["schema"];
};

export const ALL_STYLES = Object.fromEntries(
  allStyles.map((s) => [s.name, s]),
) as { [S in CatalogStyle as S["name"]]: S };

export const ALL_STYLES_SCHEMAS = Object.fromEntries(
  allStyles.map((s) => [s.name, s.schema]),
) as AllStylesSchemas;

export const ALL_STYLES_SCHEMA = getStylesSchema(ALL_STYLES);

export const getAllStylesWithAdditionalStyles = <
  T extends Record<string, { schema: z.ZodType }>,
>(
  extra: T,
) => ({ ...ALL_STYLES, ...extra });

export * from "./helpers";
export * from "./schema-utils";
export type * from "./types";
export * from "./zod";

export {
  gridColumnEndStyle,
  gridColumnStartStyle,
  gridRowEndStyle,
  gridRowStartStyle,
};
