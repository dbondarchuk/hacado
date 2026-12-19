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
} from "../../section-helpers";
import { buttonFromLabel, headingFromText, paragraphFromText } from "../text";
import type { ResolvedLayoutService, WebsitePackDefinition } from "../types";

const photo = (src: string, alt: string, h: number, r = 0): TEditorBlock => ({
  type: "Image",
  id: generateId(),
  data: {
    ...ImagePropsDefaults,
    props: { ...ImagePropsDefaults.props, src, alt, linkHref: null },
    style: {
      ...ImagePropsDefaults.style,
      width: [{ value: { value: 100, unit: "%" } }],
      height: [
        { value: { value: h, unit: "rem" } },
        {
          value: { value: Math.min(h, 20), unit: "rem" },
          breakpoint: ["max-md"],
        },
      ],
      objectFit: [{ value: "cover" }],
      borderRadius: [{ value: { value: r, unit: "px" } }],
    },
  },
});

export function composeNailsD(
  pack: WebsitePackDefinition,
  t: I18nFn<undefined, undefined>,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (p: string) =>
      t(`builder.pageBuilder.pageTemplates.${pack.id}.${p}` as BaseAllKeys),
    shared = (p: string) =>
      t(`builder.pageBuilder.pageTemplates.shared.${p}` as BaseAllKeys);

  const title = text("home.heroTitle"),
    sub = text("home.heroSubtitle"),
    book = text("home.bookCta"),
    galleryTitle = text("home.galleryTitle");

  const url = (s: ResolvedLayoutService) =>
    s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";

  const intro = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3.7, unit: "rem" },
        lineHeight: { value: 1.08, unit: "" },
      }),
      ...(sub.trim() ? [paragraphFromText(sub, { textAlign: "left" })] : []),
      buttonFromLabel(book, "/book"),
    ],
    1.4,
    { alignItems: [{ value: "flex-start" }] },
  );

  const cover = photo(
    pack.media.items[3]?.src || pack.media.generic,
    title,
    31,
  );

  cover.data.style = {
    ...cover.data.style,
    width: [
      { value: { value: 100, unit: "%" } },
      { value: { value: 75, unit: "%" }, breakpoint: ["md"] },
    ],
    alignSelf: [{ value: "flex-end" }],
  };

  const hero = [sectionShell([cover, intro])];
  const card = (s: ResolvedLayoutService) =>
    compositeContainer(
      [
        headingFromText(s.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
        }),
        ...(s.description?.trim()
          ? [paragraphFromText(s.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(shared("learnMore"), url(s), "outline"),
      ],
      1,
      { alignItems: [{ value: "flex-start" }] },
    );

  const menu = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    compositeContainer(services.map(card), 1.5, {
      display: [{ value: "grid" }],
      gridTemplateColumns: [
        { value: "1fr" },
        { value: "repeat(2, minmax(0, 1fr))", breakpoint: ["md"] },
      ],
      alignItems: [{ value: "flex-start" }],
    }),
  ]);

  const imgs = [pack.media.items[0], pack.media.items[1], pack.media.items[2]]
    .filter(Boolean)
    .map((x, i) => photo(x.src, galleryTitle, i === 1 ? 27 : 19, 2));

  const carousel = CarouselPropsDefaults();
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
          children: [
            {
              type: "Carousel",
              id: generateId(),
              data: {
                ...carousel,
                props: {
                  ...carousel.props,
                  navigation: true,
                  loop: false,
                  autoPlay: null,
                  children: imgs,
                },
                style: {
                  ...carousel.style,
                  carouselChildrenItemsPerSlide: [
                    { value: 1, breakpoint: [] },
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

  const first = services[0];
  const feature = first
    ? [
        sectionShell(
          [
            compositeContainer(
              [
                headingFromText(first.name, {
                  level: "h2",
                  textAlign: "left",
                  fontFamily: "SECONDARY",
                  titleFontSize: { value: 2.6, unit: "rem" },
                }),
                ...(first.description?.trim()
                  ? [
                      paragraphFromText(first.description, {
                        textAlign: "left",
                      }),
                    ]
                  : []),
                buttonFromLabel(shared("learnMore"), url(first), "outline"),
              ],
              1.4,
              {
                alignItems: [{ value: "flex-start" }],
                maxWidth: [{ value: { value: 44, unit: "rem" } }],
              },
            ),
          ],
          { backgroundColor: [{ value: COLORS.card.value }] },
        ),
      ]
    : [];

  const body = [text("about.body1"), text("about.body2")].filter((x) =>
    x.trim(),
  );

  const story = body.length
    ? [
        sectionShell([
          headingFromText(text("about.title"), {
            level: "h2",
            textAlign: "left",
            fontFamily: "SECONDARY",
          }),
          ...body.map((x) => paragraphFromText(x, { textAlign: "left" })),
        ]),
      ]
    : [];

  const close = sectionShell(
    [
      compositeContainer(
        [
          headingFromText(text("home.ctaTitle"), {
            level: "h2",
            textAlign: "center",
            fontFamily: "SECONDARY",
            titleFontSize: { value: 2.6, unit: "rem" },
          }),
          buttonFromLabel(book, "/book"),
        ],
        1.4,
        { alignItems: [{ value: "center" }] },
      ),
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  return {
    hero,
    sections: [
      ...(imgs.length ? [gallery] : []),
      ...(services.length ? [menu] : []),
      ...feature,
      ...story,

      close,
    ],
  };
}
