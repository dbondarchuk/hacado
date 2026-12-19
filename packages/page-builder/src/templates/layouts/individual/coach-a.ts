import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { LightboxPropsDefaults } from "../../../blocks/lightbox/schema";
import {
  COLORS,
  compositeContainer,
  gridRow,
  sectionShell,
  splitColumns,
} from "../../section-helpers";
import { buttonFromLabel, headingFromText, paragraphFromText } from "../text";
import type { ResolvedLayoutService, WebsitePackDefinition } from "../types";

type TFn = I18nFn<undefined, undefined>;

function image(src: string, alt: string, height: number): TEditorBlock {
  return {
    type: "Image",
    id: generateId(),
    data: {
      ...ImagePropsDefaults,
      props: { ...ImagePropsDefaults.props, src, alt, linkHref: null },
      style: {
        ...ImagePropsDefaults.style,
        width: [{ value: { value: 100, unit: "%" } }],
        height: [
          { value: { value: height, unit: "rem" } },
          { value: { value: 18, unit: "rem" }, breakpoint: ["max-md"] },
        ],
        objectFit: [{ value: "cover" }],
      },
    },
  };
}

/** A coaching journal: a centered proposition, photographic contact sheet and an editorial service index. */
export function composeCoachA(
  pack: WebsitePackDefinition,
  t: TFn,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.${pack.id}.${part}` as BaseAllKeys);

  const shared = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.shared.${part}` as BaseAllKeys);

  const title = text("home.heroTitle"),
    subtitle = text("home.heroSubtitle"),
    book = text("home.bookCta");

  const titleBlock = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.3, unit: "rem" },
    lineHeight: { value: 1.05, unit: "" },
  });

  titleBlock.data.style = {
    ...titleBlock.data.style,
    fontSize: [
      { value: { value: 2.1, unit: "rem" } },
      { value: { value: 4.3, unit: "rem" }, breakpoint: ["md"] },
    ],
  };

  const contactSheet = image(pack.media.generic, title, 22);
  const hero = [
    sectionShell(
      [
        splitColumns(
          titleBlock,
          compositeContainer(
            [
              ...(subtitle.trim()
                ? [paragraphFromText(subtitle, { textAlign: "left" })]
                : []),
              buttonFromLabel(book, "/book"),
            ],
            1.5,
            { alignItems: [{ value: "flex-start" }] },
          ),
          4,
        ),
      ],
      {
        padding: [
          {
            value: {
              top: { value: 4, unit: "rem" },
              bottom: { value: 3, unit: "rem" },
              left: { value: 1.5, unit: "rem" },
              right: { value: 1.5, unit: "rem" },
            },
          },
        ],
      },
    ),
    sectionShell([contactSheet], {
      padding: [
        {
          value: {
            top: { value: 0, unit: "rem" },
            bottom: { value: 2, unit: "rem" },
            left: { value: 1.5, unit: "rem" },
            right: { value: 1.5, unit: "rem" },
          },
        },
      ],
    }),
  ];

  const rows = services.map((service) =>
    compositeContainer(
      [
        headingFromText(service.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 1.6, unit: "rem" },
        }),
        ...(service.description?.trim()
          ? [paragraphFromText(service.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(
          shared("learnMore"),
          service.pageSlug
            ? `/${service.pageSlug.replace(/^\/+/, "")}`
            : "/book",
          "outline",
        ),
      ],
      0.8,
      {
        alignItems: [{ value: "flex-start" }],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomStyle: [{ value: "solid" }],
        borderBottomColor: [{ value: COLORS.border.value }],
        padding: [
          {
            value: {
              top: { value: 1, unit: "rem" },
              bottom: { value: 1, unit: "rem" },
              left: { value: 0, unit: "rem" },
              right: { value: 0, unit: "rem" },
            },
          },
        ],
      },
    ),
  );

  const servicesBody = text("home.servicesBody");
  const index = sectionShell(
    [
      headingFromText(text("home.servicesTitle"), {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 2.6, unit: "rem" },
      }),
      ...(servicesBody.trim()
        ? [paragraphFromText(servicesBody, { textAlign: "left" })]
        : []),
      compositeContainer(rows, 0.5, {
        maxWidth: [{ value: { value: 48, unit: "rem" } }],
      }),
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  const galleryTitle = text("home.galleryTitle");
  const galleryImages = [
    pack.media.items[2],
    pack.media.items[4],
    pack.media.items[5],
  ]
    .filter(Boolean)
    .map((item) => image(item.src, galleryTitle, 23));

  const gallery = sectionShell([
    headingFromText(galleryTitle, {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.7, unit: "rem" },
    }),
    {
      type: "Lightbox",
      id: generateId(),
      data: {
        ...LightboxPropsDefaults,
        props: {
          ...LightboxPropsDefaults.props,
          children: [gridRow(galleryImages, { gapRem: 1 })],
        },
      },
    },
  ]);

  const story1 = text("about.body1"),
    story2 = text("about.body2");

  const story = sectionShell([
    splitColumns(
      headingFromText(text("about.title"), {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 2.7, unit: "rem" },
      }),
      compositeContainer(
        [
          ...(story1.trim()
            ? [paragraphFromText(story1, { textAlign: "left" })]
            : []),
          ...(story2.trim()
            ? [paragraphFromText(story2, { textAlign: "left" })]
            : []),
          buttonFromLabel(book, "/book"),
        ],
        1.3,
        { alignItems: [{ value: "flex-start" }] },
      ),
      4,
    ),
  ]);

  const closing = sectionShell([
    compositeContainer(
      [
        headingFromText(text("home.ctaTitle"), {
          level: "h2",
          textAlign: "center",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 2.7, unit: "rem" },
        }),
        buttonFromLabel(book, "/book"),
      ],
      1.3,
      { alignItems: [{ value: "center" }] },
    ),
  ]);

  return {
    hero,
    sections: [
      ...(rows.length ? [index] : []),
      gallery,

      ...(story1.trim() || story2.trim() ? [story] : []),
      closing,
    ],
  };
}
