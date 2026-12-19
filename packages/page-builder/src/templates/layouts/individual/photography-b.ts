import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { CarouselPropsDefaults } from "../../../blocks/carousel/schema";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { LightboxPropsDefaults } from "../../../blocks/lightbox/schema";
import {
  COLORS,
  compositeContainer,
  sectionShell,
  splitColumns,
} from "../../section-helpers";
import { PACK_MEDIA } from "../media";
import { buttonFromLabel, headingFromText, paragraphFromText } from "../text";
import type { ResolvedLayoutService, WebsitePackDefinition } from "../types";
type TFn = I18nFn<undefined, undefined>;

function photo(
  src: string,
  alt: string,
  height: number,
  radius = 0,
): TEditorBlock {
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
            value: { value: Math.min(height, 20), unit: "rem" },
            breakpoint: ["max-md"],
          },
        ],
        objectFit: [{ value: "cover" }],
        borderRadius: [{ value: { value: radius, unit: "px" } }],
      },
    },
  };
}

export function composePhotographyB(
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
    book = text("home.bookCta"),
    galleryTitle = text("home.galleryTitle");

  // Verified representative portrait/editorial and event images from the photography media catalog.
  const portrait = PACK_MEDIA.photography_d.items;
  const event = PACK_MEDIA.photography_c.items[2].src;
  const mkCopy = (light = false) =>
    compositeContainer(
      [
        headingFromText(title, {
          level: "h1",
          textAlign: "left",
          lightText: light,
          fontFamily: "SECONDARY",
          titleFontSize: { value: 4, unit: "rem" },
          lineHeight: { value: 1.05, unit: "" },
        }),
        ...(subtitle.trim()
          ? [
              paragraphFromText(subtitle, {
                textAlign: "left",
                lightText: light,
              }),
            ]
          : []),
        buttonFromLabel(book, "/book"),
      ],
      1.4,
      {
        alignItems: [{ value: "flex-start" }],
        maxWidth: [{ value: { value: 40, unit: "rem" } }],
      },
    );

  const urls = (s: ResolvedLayoutService) =>
    s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";

  const card = (s: ResolvedLayoutService, i: number) =>
    compositeContainer(
      [
        headingFromText(s.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 1.65, unit: "rem" },
        }),
        ...(s.description?.trim()
          ? [paragraphFromText(s.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(shared("learnMore"), urls(s), "outline"),
      ],
      0.9,
      {
        alignItems: [{ value: "flex-start" }],
        padding: [
          {
            value: {
              top: { value: 1.3, unit: "rem" },
              bottom: { value: 1.3, unit: "rem" },
              left: { value: 0, unit: "rem" },
              right: { value: 0, unit: "rem" },
            },
          },
        ],
        borderBottomStyle: [{ value: "solid" }],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomColor: [{ value: COLORS.border.value }],
      },
    );

  const gallery = (srcs: string[]) =>
    sectionShell([
      headingFromText(galleryTitle, {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 2.8, unit: "rem" },
      }),
      {
        type: "Lightbox",
        id: generateId(),
        data: {
          ...LightboxPropsDefaults,
          props: {
            ...LightboxPropsDefaults.props,
            children: [
              {
                type: "Carousel",
                id: generateId(),
                data: {
                  ...CarouselPropsDefaults(),
                  props: {
                    ...CarouselPropsDefaults().props,
                    autoPlay: null,
                    loop: true,
                    navigation: true,
                    children: srcs.map((src) =>
                      photo(src, galleryTitle, 25, 36),
                    ),
                  },
                  style: {
                    ...CarouselPropsDefaults().style,
                    carouselChildrenItemsPerSlide: [
                      { value: 1 },
                      { value: 2, breakpoint: ["md"] },
                    ],
                  },
                },
              },
            ],
          },
        },
      },
    ]);

  const body1 = text("about.body1"),
    body2 = text("about.body2");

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
          ...(body1.trim()
            ? [paragraphFromText(body1, { textAlign: "left" })]
            : []),
          ...(body2.trim()
            ? [paragraphFromText(body2, { textAlign: "left" })]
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

  const hero = [
    sectionShell([
      splitColumns(photo(portrait[0].src, title, 34, 80), mkCopy(), 4),
    ]),
  ];

  const collection = gallery([portrait[1].src, portrait[2].src, event]);
  const menu = sectionShell(
    [
      headingFromText(text("home.servicesTitle"), {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
      }),
      {
        type: "Carousel",
        id: generateId(),
        data: {
          ...CarouselPropsDefaults(),
          props: {
            ...CarouselPropsDefaults().props,
            autoPlay: null,
            loop: false,
            navigation: true,
            navigationPlacement: "below",
            children: services.map(card),
          },
          style: {
            ...CarouselPropsDefaults().style,
            carouselChildrenItemsPerSlide: [
              { value: 1 },
              { value: 2, breakpoint: ["md"] },
            ],
          },
        },
      },
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  return {
    hero,
    sections: [
      collection,
      ...(services.length ? [menu] : []),

      ...(body1.trim() || body2.trim() ? [story] : []),
      closing,
    ],
  };
}
