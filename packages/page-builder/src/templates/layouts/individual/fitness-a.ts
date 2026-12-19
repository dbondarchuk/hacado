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
const image = (src: string, alt: string, height: number): TEditorBlock => ({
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
        { value: { value: 22, unit: "rem" }, breakpoint: ["max-md"] },
      ],
      objectFit: [{ value: "cover" }],
    },
  },
});

/** A training-club field guide: cinematic cover, clear program index and gym floor gallery. */
export function composeFitnessA(
  pack: WebsitePackDefinition,
  t: TFn,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.${pack.id}.${part}` as BaseAllKeys);

  const shared = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.shared.${part}` as BaseAllKeys);

  const title = text("home.heroTitle");
  const subtitle = text("home.heroSubtitle");
  const book = text("home.bookCta");
  const heroHeading = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.2, unit: "rem" },
    lineHeight: { value: 1.02, unit: "" },
  });

  const button = buttonFromLabel(book, "/book");
  button.data.style = {
    ...button.data.style,
    borderRadius: [{ value: { value: 0, unit: "px" } }],
  };

  const hero = [
    sectionShell(
      [
        splitColumns(
          compositeContainer(
            [
              heroHeading,
              ...(subtitle.trim()
                ? [
                    paragraphFromText(subtitle, {
                      textAlign: "left",
                    }),
                  ]
                : []),
              button,
            ],
            1.4,
            {
              maxWidth: [{ value: { value: 43, unit: "rem" } }],
              alignItems: [{ value: "flex-start" }],
            },
          ),
          image(pack.media.generic, title, 34),
          4,
        ),
      ],
      {
        padding: [
          {
            value: {
              top: { value: 4, unit: "rem" },
              bottom: { value: 4, unit: "rem" },
              left: { value: 2, unit: "rem" },
              right: { value: 2, unit: "rem" },
            },
          },
        ],
      },
    ),
  ];

  const cards = services.map((service) =>
    compositeContainer(
      [
        headingFromText(service.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 1.8, unit: "rem" },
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
      1,
      {
        alignItems: [{ value: "flex-start" }],
        padding: [
          {
            value: {
              top: { value: 1.5, unit: "rem" },
              bottom: { value: 1.5, unit: "rem" },
              left: { value: 1.5, unit: "rem" },
              right: { value: 1.5, unit: "rem" },
            },
          },
        ],
        backgroundColor: [{ value: COLORS.card.value }],
      },
    ),
  );

  const programs = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 3, unit: "rem" },
    }),
    ...(text("home.servicesBody").trim()
      ? [paragraphFromText(text("home.servicesBody"), { textAlign: "left" })]
      : []),
    ...(cards.length ? [cards[0]] : []),
    ...(cards.length > 1 ? [gridRow(cards.slice(1), { gapRem: 1.5 })] : []),
  ]);

  const galleryImages = [
    pack.media.items[1],
    pack.media.items[2],
    pack.media.items[3],
  ]
    .filter(Boolean)
    .map((item) => image(item.src, text("home.galleryTitle"), 22));

  const gallery = sectionShell(
    [
      headingFromText(text("home.galleryTitle"), {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3, unit: "rem" },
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
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  const story1 = text("about.body1"),
    story2 = text("about.body2");

  const story = sectionShell([
    splitColumns(
      image(
        pack.media.items[5]?.src || pack.media.generic,
        text("about.title"),
        28,
      ),
      compositeContainer(
        [
          headingFromText(text("about.title"), {
            level: "h2",
            textAlign: "left",
            fontFamily: "SECONDARY",
            titleFontSize: { value: 2.7, unit: "rem" },
          }),
          ...(story1.trim()
            ? [paragraphFromText(story1, { textAlign: "left" })]
            : []),
          ...(story2.trim()
            ? [paragraphFromText(story2, { textAlign: "left" })]
            : []),
          buttonFromLabel(book, "/book"),
        ],
        1.2,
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
          titleFontSize: { value: 2.8, unit: "rem" },
        }),
        buttonFromLabel(book, "/book"),
      ],
      1.5,
      { alignItems: [{ value: "center" }] },
    ),
  ]);

  return {
    hero,
    sections: [
      ...(services.length ? [programs] : []),
      gallery,

      ...(story1.trim() || story2.trim() ? [story] : []),
      closing,
    ],
  };
}
