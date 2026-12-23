import { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ButtonPropsDefaults } from "../blocks/button";
import {
  FLUID_COLUMNS,
  FLUID_DEFAULT_GAP,
  FLUID_DEFAULT_ROW_HEIGHT,
  FLUID_MOBILE_COLUMNS,
  FLUID_TABLET_COLUMNS,
  FluidLayoutProps,
  FluidLayoutPropsDefaults,
  FluidPlacement,
  FluidPlacementOverrides,
} from "../blocks/fluid-layout/schema";
import { HeadingPropsDefaults } from "../blocks/heading/schema";
import { InlineContainerPropsDefaults } from "../blocks/inline-container";
import { TextPropsDefaults } from "../blocks/text/schema";

export { FLUID_COLUMNS, FLUID_MOBILE_COLUMNS, FLUID_TABLET_COLUMNS };

export const BUTTON_COL_SPAN = 4;
export const BUTTON_COL_SPAN_MOBILE = 4;
export const BUTTON_ROW_SPAN = 1;

export const sectionStyle: FluidLayoutProps["style"] = {
  ...FluidLayoutPropsDefaults.style,
  padding: [
    {
      value: {
        top: { value: 3, unit: "rem" },
        right: { value: 1.5, unit: "rem" },
        bottom: { value: 3, unit: "rem" },
        left: { value: 1.5, unit: "rem" },
      },
    },
  ],
  width: [
    {
      value: { value: 100, unit: "%" },
    },
  ],
};

/** @deprecated Use sectionStyle */
export const heroSectionStyle: FluidLayoutProps["style"] = {
  ...FluidLayoutPropsDefaults.style,
  padding: [
    {
      value: {
        top: { value: 0, unit: "rem" },
        right: { value: 0, unit: "rem" },
        bottom: { value: 2, unit: "rem" },
        left: { value: 0, unit: "rem" },
      },
    },
  ],
  minHeight: [
    {
      value: { value: 28, unit: "rem" },
    },
  ],
  width: [
    {
      value: { value: 100, unit: "%" },
    },
  ],
};

/** Full-viewport hero under a fixed transparent header. */
export const fullBleedHeroStyle: FluidLayoutProps["style"] = {
  ...FluidLayoutPropsDefaults.style,
  padding: [
    {
      value: {
        top: { value: 4, unit: "rem" },
        right: { value: 1.25, unit: "rem" },
        bottom: { value: 3, unit: "rem" },
        left: { value: 1.25, unit: "rem" },
      },
    },
    {
      value: {
        top: { value: 6, unit: "rem" },
        right: { value: 1.5, unit: "rem" },
        bottom: { value: 4, unit: "rem" },
        left: { value: 1.5, unit: "rem" },
      },
      breakpoint: ["md"],
    },
  ],
  height: [
    {
      value: { value: 100, unit: "vh" },
    },
  ],
  width: [
    {
      value: { value: 100, unit: "%" },
    },
  ],
};

export function imageBackgroundStyle(
  url: string,
  options?: {
    opacity?: number;
    fullBleed?: boolean;
    backgroundColor?: string;
  },
): FluidLayoutProps["style"] {
  const {
    opacity = 35,
    fullBleed = false,
    backgroundColor = "0 0% 0%",
  } = options || {};

  return {
    ...(fullBleed ? fullBleedHeroStyle : heroSectionStyle),
    backgroundColor: [{ value: backgroundColor }],
    backgroundImage: [{ value: { type: "url", value: url } }],
    backgroundSize: [{ value: "cover" }],
    backgroundRepeat: [{ value: "no-repeat" }],
    backgroundPosition: [{ value: "center" }],
    backgroundColorOpacity: [{ value: opacity }],
    backgroundBlendMode: [{ value: "overlay" }],
  };
}

export function videoBackgroundStyle(
  poster: string,
  videoSrc: string,
  options?: {
    opacity?: number;
    fullBleed?: boolean;
    backgroundColor?: string;
  },
): FluidLayoutProps["style"] {
  return {
    ...imageBackgroundStyle(poster, options),
    backgroundVideo: [
      {
        value: {
          src: videoSrc,
          poster,
        },
      },
    ],
  };
}

export function fluidSection(
  children: TEditorBlock[],
  placements: Record<string, FluidPlacement>,
  style: FluidLayoutProps["style"] = sectionStyle,
  placementOverrides: FluidPlacementOverrides = {},
): TEditorBlock {
  return {
    type: "FluidLayout",
    id: generateId(),
    data: {
      style,
      props: {
        children,
        placements,
        placementOverrides,
        rowHeight: FLUID_DEFAULT_ROW_HEIGHT,
        gap: FLUID_DEFAULT_GAP,
      },
    },
  };
}

export function buttonPlacement(
  colStart: number,
  rowStart: number,
  zIndex = 1,
  isMobile = false,
): FluidPlacement {
  return {
    colStart,
    colEnd: colStart + (isMobile ? BUTTON_COL_SPAN_MOBILE : BUTTON_COL_SPAN),
    rowStart,
    rowEnd: rowStart + BUTTON_ROW_SPAN,
    zIndex,
  };
}

export function centeredButtonColStart(columns: number): number {
  return Math.floor((columns - BUTTON_COL_SPAN) / 2) + 1;
}

export type CopyAlign = "center" | "left";

export type CopyBlockOptions = {
  level?: "h1" | "h2" | "h3";
  textAlign?: CopyAlign;
  titleFontSize?: { value: number; unit: "rem" };
  lightText?: boolean;
  fontWeight?:
    | "normal"
    | "bold"
    | "100"
    | "200"
    | "300"
    | "400"
    | "500"
    | "600"
    | "700"
    | "800"
    | "900";
  fontFamily?:
    | "MODERN_SANS"
    | "BOOK_SANS"
    | "HEAVY_SANS"
    | "GEOMETRIC_SANS"
    | "MODERN_SERIF"
    | "BOOK_SERIF"
    | "ROUNDED_SANS"
    | "ORGANIC_SANS"
    | "PRIMARY"
    | "SECONDARY";
  letterSpacing?: { value: number; unit: "rem" | "px" };
  lineHeight?: { value: number; unit: "" | "rem" };
};

/** Mobile/tablet/desktop display sizes from a desktop rem target. */
export function responsiveDisplayFontSize(desktopRem: number) {
  // Large display heroes (4rem+) need a steeper drop so long words fit ~360px.
  const mobileScale = desktopRem >= 3.5 ? 0.36 : 0.48;
  const tabletScale = desktopRem >= 3.5 ? 0.58 : 0.68;
  const mobile = Math.min(
    1.95,
    Math.max(1.55, Math.round(desktopRem * mobileScale * 100) / 100),
  );

  const tablet = Math.min(
    2.85,
    Math.max(2.05, Math.round(desktopRem * tabletScale * 100) / 100),
  );

  return [
    { value: { value: mobile, unit: "rem" as const } },
    {
      value: { value: tablet, unit: "rem" as const },
      breakpoint: ["md" as const],
    },
    {
      value: { value: desktopRem, unit: "rem" as const },
      breakpoint: ["lg" as const],
    },
  ];
}

/** Shared typography fields for Heading / Text style bags. */
export function typographyStylePatch(options: CopyBlockOptions) {
  const {
    titleFontSize,
    lightText,
    fontWeight,
    fontFamily,
    letterSpacing,
    lineHeight,
  } = options;

  return {
    ...(titleFontSize
      ? { fontSize: responsiveDisplayFontSize(titleFontSize.value) }
      : undefined),
    // Keep long hero words on-screen on narrow viewports.
    overflowWrap: [{ value: "break-word" }],
    wordBreak: [{ value: "break-word" }],
    ...(lightText ? { color: [{ value: "0 0% 100%" }] } : undefined),
    ...(fontWeight ? { fontWeight: [{ value: fontWeight }] } : undefined),
    ...(fontFamily ? { fontFamily: [{ value: fontFamily }] } : undefined),
    ...(letterSpacing
      ? { letterSpacing: [{ value: letterSpacing }] }
      : undefined),
    ...(lineHeight ? { lineHeight: [{ value: lineHeight }] } : undefined),
  };
}

export function titleHeading(
  t: I18nFn<undefined, undefined>,
  textKey: BaseAllKeys,
  options: CopyBlockOptions = {},
): TEditorBlock {
  const headingDefaults = HeadingPropsDefaults();
  const { level = "h1", textAlign = "center" } = options;
  return {
    type: "Heading",
    id: generateId(),
    data: {
      ...headingDefaults,
      style: {
        ...headingDefaults.style,
        textAlign: [{ value: textAlign }],
        ...typographyStylePatch(options),
        padding: [
          {
            value: {
              top: { value: 0, unit: "rem" },
              right: { value: 0, unit: "rem" },
              bottom: { value: 0, unit: "rem" },
              left: { value: 0, unit: "rem" },
            },
          },
        ],
      },
      props: {
        level,
        children: [
          {
            type: "InlineContainer",
            id: generateId(),
            data: {
              style: InlineContainerPropsDefaults.style,
              props: {
                children: [
                  {
                    type: "InlineText",
                    id: generateId(),
                    data: {
                      props: { text: t(textKey) },
                    },
                  },
                ],
              },
            },
          },
        ],
      },
    },
  };
}

export function bodyText(
  t: I18nFn<undefined, undefined>,
  textKey: BaseAllKeys,
  options: Pick<CopyBlockOptions, "textAlign" | "lightText"> = {},
): TEditorBlock {
  const { textAlign = "center", lightText } = options;
  return {
    type: "Text",
    id: generateId(),
    data: {
      ...TextPropsDefaults,
      style: {
        ...TextPropsDefaults.style,
        textAlign: [{ value: textAlign }],
        ...(lightText ? { color: [{ value: "0 0% 100%" }] } : undefined),
        padding: [
          {
            value: {
              top: { value: 0, unit: "rem" },
              right: { value: 0, unit: "rem" },
              bottom: { value: 0, unit: "rem" },
              left: { value: 0, unit: "rem" },
            },
          },
        ],
      },
      props: {
        value: [{ type: "paragraph", content: [{ text: t(textKey) }] }],
      },
    },
  };
}

export function primaryButton(
  t: I18nFn<undefined, undefined>,
  labelKey: BaseAllKeys = "builder.pageBuilder.heroDefaults.primaryCta",
): TEditorBlock {
  const btn = structuredClone(ButtonPropsDefaults());
  const label = t(labelKey);
  const inlineText = (btn as any).props?.children?.[0]?.data?.props
    ?.children?.[0];

  if (inlineText?.data?.props) {
    inlineText.data.props.text = label;
  }

  return {
    type: "Button",
    id: generateId(),
    data: {
      ...btn,
      style: {
        ...btn.style,
        justifyContent: [{ value: "center" }],
      },
    },
  };
}

export function heroCopyBlocks(
  t: I18nFn<undefined, undefined>,
  titleKey: BaseAllKeys,
  subtitleKey: BaseAllKeys,
  options: CopyBlockOptions = {},
) {
  const heading = titleHeading(t, titleKey, options);
  const text = bodyText(t, subtitleKey, {
    textAlign: options.textAlign,
    lightText: options.lightText,
  });

  const button = primaryButton(t);
  return { heading, text, button };
}

export function centeredCopyPlacements(
  headingId: string,
  textId: string,
  buttonId: string,
): Record<string, FluidPlacement> {
  return {
    [headingId]: {
      colStart: 5,
      colEnd: 21,
      rowStart: 2,
      rowEnd: 6,
      zIndex: 1,
    },
    [textId]: {
      colStart: 4,
      colEnd: 22,
      rowStart: 6,
      rowEnd: 8,
      zIndex: 1,
    },
    [buttonId]: buttonPlacement(centeredButtonColStart(FLUID_COLUMNS), 8),
  };
}

export function centeredCopyOverrides(
  headingId: string,
  textId: string,
  buttonId: string,
): FluidPlacementOverrides {
  const tabletBtnCol = centeredButtonColStart(FLUID_TABLET_COLUMNS);
  return {
    tablet: {
      [headingId]: {
        colStart: 2,
        colEnd: FLUID_TABLET_COLUMNS + 1,
        rowStart: 2,
        rowEnd: 6,
        zIndex: 1,
      },
      [textId]: {
        colStart: 2,
        colEnd: FLUID_TABLET_COLUMNS + 1,
        rowStart: 7,
        rowEnd: 9,
        zIndex: 1,
      },
      [buttonId]: buttonPlacement(tabletBtnCol, 10),
    },
    mobile: {
      // Extra heading rows + a clear gap so wrapped display titles don't
      // paint over the subtitle (fluid children stretch to 100% cell height).
      [headingId]: {
        colStart: 1,
        colEnd: FLUID_MOBILE_COLUMNS + 1,
        rowStart: 1,
        rowEnd: 7,
        zIndex: 1,
      },
      [textId]: {
        colStart: 1,
        colEnd: FLUID_MOBILE_COLUMNS + 1,
        rowStart: 8,
        rowEnd: 10,
        zIndex: 1,
      },
      [buttonId]: buttonPlacement(
        centeredButtonColStart(FLUID_MOBILE_COLUMNS),
        11,
        1,
        true,
      ),
    },
  };
}

export function sectionIntroPlacements(
  headingId: string,
  textId: string,
  headingRow = 1,
): Record<string, FluidPlacement> {
  return {
    [headingId]: {
      colStart: 4,
      colEnd: 22,
      rowStart: headingRow,
      rowEnd: headingRow + 2,
      zIndex: 0,
    },
    [textId]: {
      colStart: 5,
      colEnd: 21,
      rowStart: headingRow + 2,
      rowEnd: headingRow + 4,
      zIndex: 0,
    },
  };
}

export function sectionIntroOverrides(
  headingId: string,
  textId: string,
  headingRow = 1,
): FluidPlacementOverrides {
  return {
    tablet: {
      [headingId]: {
        colStart: 2,
        colEnd: FLUID_TABLET_COLUMNS + 1,
        rowStart: headingRow,
        rowEnd: headingRow + 2,
        zIndex: 0,
      },
      [textId]: {
        colStart: 2,
        colEnd: FLUID_TABLET_COLUMNS + 1,
        rowStart: headingRow + 2,
        rowEnd: headingRow + 4,
        zIndex: 0,
      },
    },
    mobile: {
      [headingId]: {
        colStart: 1,
        colEnd: FLUID_MOBILE_COLUMNS + 1,
        rowStart: headingRow,
        rowEnd: headingRow + 2,
        zIndex: 0,
      },
      [textId]: {
        colStart: 1,
        colEnd: FLUID_MOBILE_COLUMNS + 1,
        rowStart: headingRow + 2,
        rowEnd: headingRow + 4,
        zIndex: 0,
      },
    },
  };
}

export function fullWidthPlacement(
  id: string,
  rowStart: number,
  rowEnd: number,
): FluidPlacement {
  return {
    colStart: 1,
    colEnd: FLUID_COLUMNS + 1,
    rowStart,
    rowEnd,
    zIndex: 0,
  };
}

export function columnPlacement(
  colStart: number,
  colSpan: number,
  rowStart: number,
  rowEnd: number,
  zIndex = 0,
): FluidPlacement {
  return {
    colStart,
    colEnd: colStart + colSpan,
    rowStart,
    rowEnd,
    zIndex,
  };
}

export function stackedColumnOverrides(
  blockIds: string[],
  rowStart: number,
  rowSpan = 4,
): FluidPlacementOverrides {
  const tablet: Record<string, FluidPlacement> = {};
  const mobile: Record<string, FluidPlacement> = {};
  blockIds.forEach((id, index) => {
    const row = rowStart + index * rowSpan;
    tablet[id] = {
      colStart: 1,
      colEnd: FLUID_TABLET_COLUMNS + 1,
      rowStart: row,
      rowEnd: row + rowSpan,
      zIndex: 0,
    };

    mobile[id] = {
      colStart: 1,
      colEnd: FLUID_MOBILE_COLUMNS + 1,
      rowStart: row,
      rowEnd: row + rowSpan,
      zIndex: 0,
    };
  });

  return { tablet, mobile };
}
