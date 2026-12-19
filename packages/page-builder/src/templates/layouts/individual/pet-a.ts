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

function photo(src: string, alt: string, height: number): TEditorBlock {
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
          {
            value: { value: Math.min(height, 19), unit: "rem" },
            breakpoint: ["max-md"],
          },
        ],
        objectFit: [{ value: "cover" }],
        borderRadius: [{ value: { value: 18, unit: "px" } }],
      },
    },
  };
}

/** A pet-care field journal: welcoming photography followed by an accessible service guide. */
export function composePetA(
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

  const hero = [
    sectionShell([photo(pack.media.generic, title, 22)], {
      padding: [
        {
          value: {
            top: { value: 1.5, unit: "rem" },
            bottom: { value: 0, unit: "rem" },
            left: { value: 1.5, unit: "rem" },
            right: { value: 1.5, unit: "rem" },
          },
        },
      ],
    }),
    sectionShell(
      [
        compositeContainer(
          [
            headingFromText(title, {
              level: "h1",
              textAlign: "left",
              fontFamily: "SECONDARY",
              titleFontSize: { value: 3.2, unit: "rem" },
              lineHeight: { value: 1.08, unit: "" },
            }),
            ...(subtitle.trim()
              ? [paragraphFromText(subtitle, { textAlign: "left" })]
              : []),
            buttonFromLabel(book, "/book"),
          ],
          1.2,
          {
            alignItems: [{ value: "flex-start" }],
            maxWidth: [{ value: { value: 50, unit: "rem" } }],
          },
        ),
      ],
      {
        padding: [
          {
            value: {
              top: { value: 2.5, unit: "rem" },
              bottom: { value: 3, unit: "rem" },
              left: { value: 1.5, unit: "rem" },
              right: { value: 1.5, unit: "rem" },
            },
          },
        ],
      },
    ),
  ];

  const cards = services.map((service) =>
    compositeContainer(
      [
        photo(service.imageUrl || pack.media.generic, service.name, 17),
        headingFromText(service.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 1.7, unit: "rem" },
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
      { alignItems: [{ value: "flex-start" }] },
    ),
  );

  const servicesBody = text("home.servicesBody");
  const menu = sectionShell(
    [
      headingFromText(text("home.servicesTitle"), {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 2.8, unit: "rem" },
      }),
      ...(servicesBody.trim()
        ? [paragraphFromText(servicesBody, { textAlign: "left" })]
        : []),
      gridRow(cards, { gapRem: 2 }),
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  const galleryTitle = text("home.galleryTitle");
  const galleryImages = [
    pack.media.items[2],
    pack.media.items[3],
    pack.media.items[7],
  ]
    .filter(Boolean)
    .map((item) => photo(item.src, galleryTitle, 22));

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
      photo(
        pack.media.items[6]?.src || pack.media.generic,
        text("about.title"),
        24,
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
      ...(cards.length ? [menu] : []),
      gallery,

      ...(story1.trim() || story2.trim() ? [story] : []),
      closing,
    ],
  };
}
