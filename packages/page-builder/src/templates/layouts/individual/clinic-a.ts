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
          { value: { value: 19, unit: "rem" }, breakpoint: ["max-md"] },
        ],
        objectFit: [{ value: "cover" }],
        borderRadius: [{ value: { value: 8, unit: "px" } }],
      },
    },
  };
}

/** A clinic homepage led by practical entry points, followed by clear care choices. */
export function composeClinicA(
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

  const url = (s: ResolvedLayoutService) =>
    s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";

  const intro = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3.3, unit: "rem" },
        lineHeight: { value: 1.12, unit: "" },
      }),
      ...(subtitle.trim()
        ? [paragraphFromText(subtitle, { textAlign: "left" })]
        : []),
      buttonFromLabel(book, "/book"),
    ],
    1.3,
    {
      alignItems: [{ value: "flex-start" }],
      maxWidth: [{ value: { value: 48, unit: "rem" } }],
    },
  );

  const quickLinks = services.slice(0, 3).map((service) =>
    compositeContainer(
      [
        headingFromText(service.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "PRIMARY",
          titleFontSize: { value: 1.3, unit: "rem" },
        }),
        buttonFromLabel(shared("learnMore"), url(service), "outline"),
      ],
      0.7,
      {
        alignItems: [{ value: "flex-start" }],
        padding: [
          {
            value: {
              top: { value: 1, unit: "rem" },
              bottom: { value: 1, unit: "rem" },
              left: { value: 1, unit: "rem" },
              right: { value: 1, unit: "rem" },
            },
          },
        ],
        backgroundColor: [{ value: COLORS.card.value }],
      },
    ),
  );

  const hero = [
    sectionShell([
      intro,
      ...(quickLinks.length ? [gridRow(quickLinks, { gapRem: 1 })] : []),
    ]),
  ];

  const cards = services.map((service) =>
    compositeContainer(
      [
        headingFromText(service.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 1.5, unit: "rem" },
        }),
        ...(service.description?.trim()
          ? [paragraphFromText(service.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(shared("learnMore"), url(service), "outline"),
      ],
      1,
      {
        alignItems: [{ value: "flex-start" }],
        padding: [
          {
            value: {
              top: { value: 1.3, unit: "rem" },
              bottom: { value: 1.3, unit: "rem" },
              left: { value: 1.3, unit: "rem" },
              right: { value: 1.3, unit: "rem" },
            },
          },
        ],
        backgroundColor: [{ value: COLORS.card.value }],
      },
    ),
  );

  const servicesSection = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    compositeContainer(cards, 1, {
      maxWidth: [{ value: { value: 54, unit: "rem" } }],
    }),
  ]);

  const first = services[0];
  const feature = first
    ? [
        sectionShell([
          splitColumns(
            image(pack.media.generic, title, 26),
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
              1.2,
              { alignItems: [{ value: "flex-start" }] },
            ),
            4,
          ),
        ]),
      ]
    : [];

  const galleryImages = [
    pack.media.items[1],
    pack.media.items[2],
    pack.media.items[3],
  ].filter(Boolean);

  const gallery = galleryImages.length
    ? [
        sectionShell([
          headingFromText(text("home.galleryTitle"), {
            level: "h2",
            textAlign: "left",
            fontFamily: "SECONDARY",
            titleFontSize: { value: 2.6, unit: "rem" },
          }),
          {
            type: "Lightbox",
            id: generateId(),
            data: {
              ...LightboxPropsDefaults,
              props: {
                ...LightboxPropsDefaults.props,
                children: [
                  gridRow(
                    galleryImages.map((item) => image(item.src, title, 19)),
                    { gapRem: 1 },
                  ),
                ],
              },
            },
          },
        ]),
      ]
    : [];

  const closing = sectionShell(
    [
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
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  return {
    hero,
    sections: [
      ...feature,
      ...(services.length ? [servicesSection] : []),

      ...gallery,
      closing,
    ],
  };
}
