import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { CarouselPropsDefaults } from "../../../blocks/carousel/schema";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { LightboxPropsDefaults } from "../../../blocks/lightbox/schema";
import {
  compositeContainer,
  gridRow,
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
            value: { value: Math.min(height, 22), unit: "rem" },
            breakpoint: ["max-md"],
          },
        ],
        objectFit: [{ value: "cover" }],
        borderRadius: [{ value: { value: radius, unit: "px" } }],
      },
    },
  };
}

function destination(s: ResolvedLayoutService) {
  return s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";
}

/** Portfolio gym: a spare masthead gives way to a curated photographic training wall. */
export function composeFitnessD(
  pack: WebsitePackDefinition,
  t: TFn,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (k: string) =>
    t(`builder.pageBuilder.pageTemplates.${pack.id}.${k}` as BaseAllKeys);

  const shared = (k: string) =>
    t(`builder.pageBuilder.pageTemplates.shared.${k}` as BaseAllKeys);

  const title = text("home.heroTitle"),
    sub = text("home.heroSubtitle"),
    book = text("home.bookCta"),
    label = text("home.galleryTitle");

  const heading = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.1, unit: "rem" },
    lineHeight: { value: 1.05, unit: "" },
  });

  heading.data.style = {
    ...heading.data.style,
    fontSize: [
      { value: { value: 2.2, unit: "rem" } },
      { value: { value: 4.1, unit: "rem" }, breakpoint: ["md"] },
    ],
  };

  const intro = compositeContainer(
    [
      heading,
      ...(sub.trim() ? [paragraphFromText(sub, { textAlign: "left" })] : []),
      buttonFromLabel(book, "/book"),
    ],
    1.4,
    {
      alignItems: [{ value: "flex-start" }],
      maxWidth: [{ value: { value: 52, unit: "rem" } }],
    },
  );

  const hero = [sectionShell([intro])];
  const shots = [
    pack.media.items[0],
    pack.media.items[1],
    pack.media.items[2],
    pack.media.items[4],
  ]
    .filter(Boolean)
    .map((x, i) => photo(x.src, label, i === 0 ? 31 : 15));

  const wall =
    shots.length === 4
      ? splitColumns(
          shots[0],
          compositeContainer(
            [shots[1], splitColumns(shots[2], shots[3], 1)],
            1,
          ),
          1,
        )
      : gridRow(shots, { gapRem: 1 });

  const gallery = sectionShell([
    headingFromText(label, {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
    }),
    {
      type: "Lightbox",
      id: generateId(),
      data: {
        ...LightboxPropsDefaults,
        props: { ...LightboxPropsDefaults.props, children: [wall] },
      },
    },
  ]);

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
        buttonFromLabel(shared("learnMore"), destination(s), "outline"),
      ],
      0.8,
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
        borderTopStyle: [{ value: "solid" }],
        borderTopWidth: [{ value: { value: 1, unit: "px" } }],
        borderTopColor: [{ value: "0 0% 55%" }],
      },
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

  const index = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    serviceCarousel,
  ]);

  const first = services[0];
  const feature = first
    ? sectionShell([
        splitColumns(
          photo(pack.media.generic, title, 25),
          compositeContainer(
            [
              headingFromText(first.name, {
                level: "h2",
                textAlign: "left",
                fontFamily: "SECONDARY",
              }),
              ...(first.description?.trim()
                ? [paragraphFromText(first.description, { textAlign: "left" })]
                : []),
              buttonFromLabel(
                shared("learnMore"),
                destination(first),
                "outline",
              ),
            ],
            1.3,
            { alignItems: [{ value: "flex-start" }] },
          ),
          4,
        ),
      ])
    : null;

  const body = [text("about.body1"), text("about.body2")].filter((x) =>
    x.trim(),
  );

  const story = body.length
    ? sectionShell([
        headingFromText(text("about.title"), {
          level: "h2",
          textAlign: "left",
          fontFamily: "SECONDARY",
        }),
        ...body.map((x) => paragraphFromText(x, { textAlign: "left" })),
      ])
    : null;

  const end = sectionShell([
    compositeContainer(
      [
        headingFromText(text("home.ctaTitle"), {
          level: "h2",
          textAlign: "center",
          fontFamily: "SECONDARY",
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
      gallery,
      ...(cards.length ? [index] : []),
      ...(feature ? [feature] : []),

      ...(story ? [story] : []),
      end,
    ],
  };
}
