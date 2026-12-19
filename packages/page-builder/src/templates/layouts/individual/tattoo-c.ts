import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { CarouselPropsDefaults } from "../../../blocks/carousel/schema";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { LightboxPropsDefaults } from "../../../blocks/lightbox/schema";
import { imageBackgroundStyle } from "../../fluid-helpers";
import {
  COLORS,
  compositeContainer,
  sectionShell,
  splitColumns,
} from "../../section-helpers";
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

export function composeTattooC(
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

  const serviceUrl = (pageSlug?: string) =>
    pageSlug ? `/${pageSlug.replace(/^\/+/, "")}` : "/book";

  const makeCopy = (light = false) =>
    compositeContainer(
      [
        headingFromText(title, {
          level: "h1",
          textAlign: "left",
          lightText: light,
          fontFamily: "SECONDARY",
          titleFontSize: { value: 3.8, unit: "rem" },
          lineHeight: { value: 1.04, unit: "" },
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

  const makeGallery = () =>
    ({
      type: "Lightbox",
      id: generateId(),
      data: {
        ...LightboxPropsDefaults,
        props: {
          ...LightboxPropsDefaults.props,
          children: [
            splitColumns(
              photo(pack.media.after || pack.media.generic, galleryTitle, 26),
              photo(
                pack.media.items[0]?.src || pack.media.generic,
                galleryTitle,
                26,
              ),
              1,
            ),
          ],
        },
      },
    }) as TEditorBlock;

  const serviceBlock = (s: ResolvedLayoutService) =>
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
        buttonFromLabel(shared("learnMore"), serviceUrl(s.pageSlug), "outline"),
      ],
      1,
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
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomStyle: [{ value: "solid" }],
        borderBottomColor: [{ value: COLORS.border.value }],
      },
    );

  const serviceTitle = () =>
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    });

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

  const copy = makeCopy(true);
  const cta = copy.data.props.children[copy.data.props.children.length - 1];
  cta.data.style = {
    ...cta.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "0 0% 8%" }],
  };

  const hero = [
    compositeContainer([copy], 0, {
      ...imageBackgroundStyle(pack.media.generic, {
        opacity: 68,
        fullBleed: true,
      }),
      backgroundBlendMode: [{ value: "multiply" }],
      height: [{ value: { value: 68, unit: "vh" } }],
      minHeight: [{ value: { value: 29, unit: "rem" } }],
      justifyContent: [{ value: "center" }],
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
    }),
  ];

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
        children: services.map(serviceBlock),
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

  const menu = sectionShell([serviceTitle(), serviceCarousel]);
  const gallery = sectionShell(
    [
      headingFromText(galleryTitle, {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
      }),
      makeGallery(),
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  return {
    hero,
    sections: [
      ...(services.length ? [menu] : []),
      gallery,

      ...(body1.trim() || body2.trim() ? [story] : []),
      closing,
    ],
  };
}
