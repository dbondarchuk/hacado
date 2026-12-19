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
  gridRow,
  sectionShell,
  splitColumns,
} from "../../section-helpers";
import { composeFullscreenHero } from "../art-direction-fullscreen";
import { buttonFromLabel, headingFromText, paragraphFromText } from "../text";
import type { ResolvedLayoutService, WebsitePackDefinition } from "../types";
const photo = (
  src: string,
  alt: string,
  h: number,
  radius = 0,
): TEditorBlock => ({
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
          value: { value: Math.min(20, h), unit: "rem" },
          breakpoint: ["max-md"],
        },
      ],
      objectFit: [{ value: "cover" }],
      borderRadius: [{ value: { value: radius, unit: "px" } }],
    },
  },
});

export function composeSpaD(
  pack: WebsitePackDefinition,
  t: I18nFn<undefined, undefined>,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (p: string) =>
    t(`builder.pageBuilder.pageTemplates.${pack.id}.${p}` as BaseAllKeys);

  const shared = (p: string) =>
    t(`builder.pageBuilder.pageTemplates.shared.${p}` as BaseAllKeys);

  const title = text("home.heroTitle"),
    subtitle = text("home.heroSubtitle"),
    book = text("home.bookCta");

  const url = (s: ResolvedLayoutService) =>
    s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";

  const intro = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3.6, unit: "rem" },
        lineHeight: { value: 1.08, unit: "" },
      }),
      ...(subtitle.trim()
        ? [paragraphFromText(subtitle, { textAlign: "left" })]
        : []),
      buttonFromLabel(book, "/book"),
    ],
    1.4,
    { alignItems: [{ value: "flex-start" }] },
  );

  const full = composeFullscreenHero(pack, t);
  const hero = full?.blocks ?? [sectionShell([intro])];
  const cards = services.map((s) =>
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
    ),
  );

  const serviceCarousel: TEditorBlock = {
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
        children: cards,
      },
      style: {
        ...CarouselPropsDefaults().style,
        carouselChildrenItemsPerSlide: [
          { value: 1 },
          { value: 2, breakpoint: ["md"] },
        ],
      },
    },
  };

  const list = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    serviceCarousel,
  ]);

  const imgs = [pack.media.items[1], pack.media.items[2], pack.media.items[3]]
    .filter(Boolean)
    .map((x) => photo(x.src, text("home.galleryTitle"), 20, 8));

  const gallery = sectionShell([
    headingFromText(text("home.galleryTitle"), {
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
          children: [gridRow(imgs, { gapRem: 1.5 })],
        },
      },
    },
  ]);

  const first = services[0];
  const feature = first
    ? [
        sectionShell([
          splitColumns(
            photo(pack.media.items[5]?.src || pack.media.generic, title, 30),
            compositeContainer(
              [
                headingFromText(first!.name, {
                  level: "h2",
                  textAlign: "left",
                  fontFamily: "SECONDARY",
                  titleFontSize: { value: 2.5, unit: "rem" },
                }),
                ...(first!.description?.trim()
                  ? [
                      paragraphFromText(first!.description, {
                        textAlign: "left",
                      }),
                    ]
                  : []),
                buttonFromLabel(shared("learnMore"), url(first!), "outline"),
              ],
              1.2,
              { alignItems: [{ value: "flex-start" }] },
            ),
            4,
          ),
        ]),
      ]
    : [];

  const storyBody = [text("about.body1"), text("about.body2")].filter((x) =>
    x.trim(),
  );

  const story = storyBody.length
    ? [
        sectionShell([
          headingFromText(text("about.title"), {
            level: "h2",
            textAlign: "left",
            fontFamily: "SECONDARY",
          }),
          ...storyBody.map((x) => paragraphFromText(x, { textAlign: "left" })),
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
      ...(cards.length ? [list] : []),
      ...feature,
      ...story,

      close,
    ],
  };
}
