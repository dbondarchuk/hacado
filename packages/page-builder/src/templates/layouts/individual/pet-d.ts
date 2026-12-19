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

export function composePetD(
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
    label = text("home.galleryTitle");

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
    pack.media.items[1]?.src || pack.media.generic,
    title,
    31,
  );

  cover.data.style = {
    ...cover.data.style,
    width: [
      { value: { value: 100, unit: "%" } },
      { value: { value: 78, unit: "%" }, breakpoint: ["md"] },
    ],
    alignSelf: [{ value: "flex-end" }],
  };

  const hero = [sectionShell([intro, cover])];
  const card = (s: ResolvedLayoutService, i: number) =>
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
      {
        alignItems: [{ value: "flex-start" }],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomStyle: [{ value: "solid" }],
        borderBottomColor: [{ value: COLORS.border.value }],
        padding: [
          {
            value: {
              top: { value: 0, unit: "rem" },
              bottom: { value: 1.5, unit: "rem" },
              left: { value: 0, unit: "rem" },
              right: { value: 0, unit: "rem" },
            },
          },
        ],
      },
    );

  const menu = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    compositeContainer(services.map(card), 1.5, {
      maxWidth: [{ value: { value: 44, unit: "rem" } }],
    }),
  ]);

  const imgs = [pack.media.items[4], pack.media.items[3], pack.media.items[5]]
    .filter(Boolean)
    .map((x) => photo(x.src, label, 20, 8));

  const gallery = sectionShell([
    headingFromText(label, {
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
                ...CarouselPropsDefaults(),
                props: {
                  ...CarouselPropsDefaults().props,
                  autoPlay: null,
                  loop: true,
                  navigation: true,
                  children: imgs,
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

  const first = services[0];
  const feature = first
    ? [
        sectionShell([
          splitColumns(
            photo(first.imageUrl || pack.media.generic, title, 26),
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
