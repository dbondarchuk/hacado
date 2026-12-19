import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { LightboxPropsDefaults } from "../../../blocks/lightbox/schema";
import { imageBackgroundStyle } from "../../fluid-helpers";
import {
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
          {
            value: { value: Math.min(height, 20), unit: "rem" },
            breakpoint: ["max-md"],
          },
        ],
        objectFit: [{ value: "cover" }],
      },
    },
  };
}

/** An approachable field guide for a local home-service business. */
export function composeHomeServicesA(
  pack: WebsitePackDefinition,
  t: TFn,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.${pack.id}.${part}` as BaseAllKeys);

  const shared = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.shared.${part}` as BaseAllKeys);

  const title = text("home.heroTitle");
  const book = text("home.bookCta");
  const heading = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    lightText: true,
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4, unit: "rem" },
    lineHeight: { value: 1.05, unit: "" },
  });

  heading.data.style = {
    ...heading.data.style,
    maxWidth: [{ value: { value: 42, unit: "rem" } }],
  };

  const heroButton = buttonFromLabel(book, "/book");
  heroButton.data.style = {
    ...heroButton.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "0 0% 8%" }],
    borderRadius: [{ value: { value: 4, unit: "px" } }],
  };

  const subtitle = text("home.heroSubtitle");
  const hero = [
    compositeContainer(
      [
        heading,
        ...(subtitle.trim()
          ? [
              paragraphFromText(subtitle, {
                textAlign: "left",
                lightText: true,
              }),
            ]
          : []),
        heroButton,
      ],
      1.4,
      {
        ...imageBackgroundStyle(pack.media.generic, {
          opacity: 65,
          fullBleed: true,
        }),
        backgroundBlendMode: [{ value: "multiply" }],
        minHeight: [{ value: { value: 36, unit: "rem" } }],
        justifyContent: [{ value: "center" }],
        alignItems: [{ value: "flex-start" }],
        padding: [
          {
            value: {
              top: { value: 4, unit: "rem" },
              bottom: { value: 4, unit: "rem" },
              left: { value: 3, unit: "rem" },
              right: { value: 3, unit: "rem" },
            },
          },
        ],
      },
    ),
  ];

  const serviceCards = services.map((service) =>
    compositeContainer(
      [
        headingFromText(service.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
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

  const serviceSection = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    compositeContainer(serviceCards, 1.5, {
      display: [{ value: "grid" }],
      gridTemplateColumns: [
        { value: "1fr" },
        { value: "repeat(2, minmax(0, 1fr))", breakpoint: ["md"] },
      ],
      alignItems: [{ value: "flex-start" }],
    }),
  ]);

  const feature = services[0];
  const featuredSection = feature
    ? sectionShell([
        splitColumns(
          image(feature.imageUrl || pack.media.generic, feature.name, 26),
          compositeContainer(
            [
              headingFromText(feature.name, {
                level: "h2",
                textAlign: "left",
                fontFamily: "SECONDARY",
              }),
              ...(feature.description?.trim()
                ? [
                    paragraphFromText(feature.description, {
                      textAlign: "left",
                    }),
                  ]
                : []),
              buttonFromLabel(
                shared("learnMore"),
                feature.pageSlug
                  ? `/${feature.pageSlug.replace(/^\/+/, "")}`
                  : "/book",
                "outline",
              ),
            ],
            1.2,
            { alignItems: [{ value: "flex-start" }] },
          ),
          4,
        ),
      ])
    : null;

  // A clean interior and a working electrician are both relevant to this pack;
  // avoid unverified photos tagged as unrelated home-maintenance work.
  const galleryImages = [pack.media.items[2], pack.media.items[4]]
    .filter(Boolean)
    .map((item) => image(item.src, text("home.galleryTitle"), 22));

  const gallery = sectionShell([
    headingFromText(text("home.galleryTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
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

  const closing = sectionShell([
    compositeContainer(
      [
        headingFromText(text("home.ctaTitle"), {
          level: "h2",
          textAlign: "left",
          fontFamily: "SECONDARY",
        }),
        buttonFromLabel(book, "/book"),
      ],
      1,
      { alignItems: [{ value: "flex-start" }] },
    ),
  ]);

  return {
    hero,
    sections: [
      ...(services.length ? [serviceSection] : []),
      ...(featuredSection ? [featuredSection] : []),
      ...(galleryImages.length ? [gallery] : []),

      closing,
    ],
  };
}
