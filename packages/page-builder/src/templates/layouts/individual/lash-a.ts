import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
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
          { value: { value: 22, unit: "rem" }, breakpoint: ["max-md"] },
        ],
        objectFit: [{ value: "cover" }],
        borderRadius: [{ value: { value: 2, unit: "px" } }],
      },
    },
  };
}

/** A lash studio's treatment journal: a right-aligned editorial cover and visual treatment folio. */
export function composeLashA(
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

  const heading = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.1, unit: "rem" },
    lineHeight: { value: 1.08, unit: "" },
  });

  heading.data.style = {
    ...heading.data.style,
    textAlign: [{ value: "right" }],
  };

  const description = paragraphFromText(subtitle, { textAlign: "left" });
  description.data.style = {
    ...description.data.style,
    textAlign: [{ value: "right" }],
  };

  const hero = [
    sectionShell(
      [
        compositeContainer(
          [
            heading,
            ...(subtitle.trim() ? [description] : []),
            buttonFromLabel(book, "/book"),
          ],
          1.6,
          {
            alignItems: [{ value: "flex-end" }],
            maxWidth: [{ value: { value: 46, unit: "rem" } }],
            margin: [
              {
                value: {
                  top: { value: 0, unit: "rem" },
                  bottom: { value: 0, unit: "rem" },
                  left: "auto",
                  right: { value: 0, unit: "rem" },
                },
              },
            ],
          },
        ),
      ],
      {
        padding: [
          {
            value: {
              top: { value: 5, unit: "rem" },
              bottom: { value: 4, unit: "rem" },
              left: { value: 1.5, unit: "rem" },
              right: { value: 1.5, unit: "rem" },
            },
          },
        ],
      },
    ),
  ];

  const galleryTitle = text("home.galleryTitle");
  // Both local assets were visually checked: they show lash extensions being applied.
  const galleryImages = [
    photo("/pages/templates/photos/demo-lash-bc.jpg", galleryTitle, 29),
    photo("/pages/templates/photos/demo-lash-room.jpg", galleryTitle, 29),
  ];

  const gallery = sectionShell([
    headingFromText(galleryTitle, {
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
          children: [splitColumns(galleryImages[0], galleryImages[1], 1)],
        },
      },
    },
  ]);

  const rows = services.map((service) =>
    compositeContainer(
      [
        splitColumns(
          compositeContainer(
            [
              headingFromText(service.name, {
                level: "h3",
                textAlign: "left",
                fontFamily: "SECONDARY",
                titleFontSize: { value: 1.65, unit: "rem" },
              }),
            ],
            0.6,
          ),
          compositeContainer(
            [
              ...(service.description?.trim()
                ? [
                    paragraphFromText(service.description, {
                      textAlign: "left",
                    }),
                  ]
                : []),
              buttonFromLabel(
                shared("learnMore"),
                service.pageSlug
                  ? `/${service.pageSlug.replace(/^\/+/, "")}`
                  : "/book",
                "outline",
              ),
            ],
            0.8,
            { alignItems: [{ value: "flex-start" }] },
          ),
          3,
        ),
      ],
      0,
      {
        borderBottomStyle: [{ value: "solid" }],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomColor: [{ value: COLORS.border.value }],
        padding: [
          {
            value: {
              top: { value: 1.5, unit: "rem" },
              bottom: { value: 1.5, unit: "rem" },
              left: { value: 0, unit: "rem" },
              right: { value: 0, unit: "rem" },
            },
          },
        ],
      },
    ),
  );

  const menu = sectionShell(
    [
      headingFromText(text("home.servicesTitle"), {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 2.8, unit: "rem" },
      }),
      ...rows,
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  const story1 = text("about.body1"),
    story2 = text("about.body2");

  const story = sectionShell(
    [
      splitColumns(
        headingFromText(text("about.title"), {
          level: "h2",
          textAlign: "left",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 2.6, unit: "rem" },
        }),
        compositeContainer(
          [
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
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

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
      1.4,
      { alignItems: [{ value: "center" }] },
    ),
  ]);

  return {
    hero,
    sections: [
      gallery,
      ...(rows.length ? [menu] : []),

      ...(story1.trim() || story2.trim() ? [story] : []),
      closing,
    ],
  };
}
