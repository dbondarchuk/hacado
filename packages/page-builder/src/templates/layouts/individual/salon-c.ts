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
      },
    },
  };
}

export function composeSalonC(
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

  const url = (s: ResolvedLayoutService) =>
    s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";

  const copy = (light = false) =>
    compositeContainer(
      [
        headingFromText(title, {
          level: "h1",
          textAlign: "left",
          lightText: light,
          fontFamily: "SECONDARY",
          titleFontSize: { value: 4, unit: "rem" },
          lineHeight: { value: 1.03, unit: "" },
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
        maxWidth: [{ value: { value: 46, unit: "rem" } }],
      },
    );

  const entry = (s: ResolvedLayoutService) =>
    compositeContainer(
      [
        headingFromText(s.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 1.7, unit: "rem" },
        }),
        ...(s.description?.trim()
          ? [paragraphFromText(s.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(shared("learnMore"), url(s), "outline"),
      ],
      1,
      {
        alignItems: [{ value: "flex-start" }],
        padding: [
          {
            value: {
              top: { value: 1.4, unit: "rem" },
              bottom: { value: 1.4, unit: "rem" },
              left: { value: 0, unit: "rem" },
              right: { value: 0, unit: "rem" },
            },
          },
        ],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomStyle: [{ value: "solid" }],
        borderBottomColor: [{ value: COLORS.border.value }],
      },
    );

  // Existing pack photos individually checked: styled hair, salon interior, and a stylist at work. They are examples, not before/after claims.
  const shots = [
    pack.media.items[0].src,
    pack.media.items[1].src,
    pack.media.items[3].src,
  ];

  const lightbox = () =>
    ({
      type: "Lightbox",
      id: generateId(),
      data: {
        ...LightboxPropsDefaults,
        props: {
          ...LightboxPropsDefaults.props,
          children: [
            gridRow(
              shots.map((src, i) =>
                photo(src, galleryTitle, i === 1 ? 24 : 20),
              ),
              { gapRem: 1 },
            ),
          ],
        },
      },
    }) as TEditorBlock;

  const gallery = sectionShell([
    headingFromText(galleryTitle, {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    lightbox(),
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

  // Strong type and a high-contrast service index distinguish this studio.
  const intro = copy(true);
  const button =
    intro.data.props.children[intro.data.props.children.length - 1];

  button.data.style = {
    ...button.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "15 18% 9%" }],
    borderRadius: [{ value: { value: 0, unit: "px" } }],
  };

  const hero = [
    sectionShell([intro], {
      backgroundColor: [{ value: "15 18% 9%" }],
      padding: [
        {
          value: {
            top: { value: 5, unit: "rem" },
            bottom: { value: 5, unit: "rem" },
            left: { value: 1.5, unit: "rem" },
            right: { value: 1.5, unit: "rem" },
          },
        },
      ],
    }),
  ];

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
            navigation: true,
            navigationPlacement: "below",
            loop: false,
            autoPlay: null,
            children: services.map(entry),
          },
          style: {
            ...CarouselPropsDefaults().style,
            carouselChildrenItemsPerSlide: [
              { value: 1, breakpoint: [] },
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
      gallery,
      ...(services.length ? [menu] : []),

      ...(body1.trim() || body2.trim() ? [story] : []),
      closing,
    ],
  };
}
