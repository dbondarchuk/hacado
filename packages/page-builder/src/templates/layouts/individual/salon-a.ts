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
          {
            value: { value: Math.min(height, 23), unit: "rem" },
            breakpoint: ["max-md"],
          },
        ],
        objectFit: [{ value: "cover" }],
      },
    },
  };
}

/** A salon's editorial journal: a portrait-led masthead and a restrained service menu. */
export function composeSalonA(
  pack: WebsitePackDefinition,
  t: TFn,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.${pack.id}.${part}` as BaseAllKeys);

  const title = text("home.heroTitle");
  const book = text("home.bookCta");
  const subtitle = text("home.heroSubtitle");
  const storyBody = [text("about.body1"), text("about.body2")].filter((s) =>
    s.trim(),
  );

  const heroButton = buttonFromLabel(book, "/book");
  const heroHeading = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 3.7, unit: "rem" },
    lineHeight: { value: 1.08, unit: "" },
  });

  heroHeading.data.style = {
    ...heroHeading.data.style,
    fontSize: [
      { value: { value: 2.1, unit: "rem" } },
      { value: { value: 3.7, unit: "rem" }, breakpoint: ["md"] },
    ],
  };

  const intro = compositeContainer(
    [
      heroHeading,
      ...(subtitle.trim()
        ? [paragraphFromText(subtitle, { textAlign: "left" })]
        : []),
      heroButton,
    ],
    1.5,
    {
      alignItems: [{ value: "flex-start" }],
      justifyContent: [{ value: "center" }],
      maxWidth: [{ value: { value: 40, unit: "rem" } }],
    },
  );

  const hero = sectionShell([
    compositeContainer(
      [
        photo(pack.media.items[3]?.src || pack.media.generic, title, 38),
        compositeContainer(
          [
            intro,
            photo(pack.media.items[4]?.src || pack.media.generic, title, 14),
          ],
          3,
        ),
      ],
      3,
      {
        display: [{ value: "grid" }],
        gridTemplateColumns: [
          { value: "1fr" },
          { value: "1.35fr 1fr", breakpoint: ["md"] },
        ],
        alignItems: [{ value: "center" }],
      },
    ),
  ]);

  const rows = services.map((service) =>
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
          t("builder.pageBuilder.pageTemplates.shared.learnMore"),
          service.pageSlug
            ? `/${service.pageSlug.replace(/^\/+/, "")}`
            : "/book",
          "outline",
        ),
      ],
      0.65,
      {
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
        alignItems: [{ value: "flex-start" }],
      },
    ),
  );

  const menu = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.5, unit: "rem" },
    }),
    compositeContainer(rows, 1.5, {
      display: [{ value: "grid" }],
      gridTemplateColumns: [
        { value: "1fr" },
        { value: "repeat(2, minmax(0, 1fr))", breakpoint: ["md"] },
      ],
      alignItems: [{ value: "flex-start" }],
    }),
  ]);

  const story = storyBody.length
    ? [
        sectionShell(
          [
            compositeContainer(
              [
                headingFromText(text("about.title"), {
                  level: "h2",
                  textAlign: "left",
                  fontFamily: "SECONDARY",
                  titleFontSize: { value: 2.8, unit: "rem" },
                }),
                ...storyBody.map((body) =>
                  paragraphFromText(body, { textAlign: "left" }),
                ),
              ],
              1.5,
              { maxWidth: [{ value: { value: 45, unit: "rem" } }] },
            ),
          ],
          { backgroundColor: [{ value: COLORS.card.value }] },
        ),
      ]
    : [];

  const galleryItems = [
    pack.media.items[1],
    pack.media.items[3],
    pack.media.items[0],
  ].filter(Boolean);

  const gallery =
    galleryItems.length === 3
      ? [
          sectionShell([
            headingFromText(text("home.galleryTitle"), {
              level: "h2",
              textAlign: "left",
              fontFamily: "SECONDARY",
              titleFontSize: { value: 3, unit: "rem" },
            }),
            {
              type: "Lightbox",
              id: generateId(),
              data: {
                ...LightboxPropsDefaults,
                props: {
                  ...LightboxPropsDefaults.props,
                  children: [
                    splitColumns(
                      photo(galleryItems[0].src, text("home.galleryTitle"), 35),
                      compositeContainer(
                        [
                          photo(
                            galleryItems[1].src,
                            text("home.galleryTitle"),
                            17,
                          ),
                          photo(
                            galleryItems[2].src,
                            text("home.galleryTitle"),
                            17,
                          ),
                        ],
                        1,
                      ),
                      1,
                    ),
                  ],
                },
              },
            },
          ]),
        ]
      : [];

  const featured = services[0];
  const spotlight = featured
    ? [
        sectionShell([
          splitColumns(
            photo(pack.media.generic, title, 30),
            compositeContainer(
              [
                headingFromText(featured.name, {
                  level: "h2",
                  textAlign: "left",
                  fontFamily: "SECONDARY",
                  titleFontSize: { value: 2.8, unit: "rem" },
                }),
                ...(featured.description?.trim()
                  ? [
                      paragraphFromText(featured.description, {
                        textAlign: "left",
                      }),
                    ]
                  : []),
                buttonFromLabel(
                  t("builder.pageBuilder.pageTemplates.shared.learnMore"),
                  featured.pageSlug
                    ? `/${featured.pageSlug.replace(/^\/+/, "")}`
                    : "/book",
                  "outline",
                ),
              ],
              1.5,
              { alignItems: [{ value: "flex-start" }] },
            ),
            4,
          ),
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
            titleFontSize: { value: 3, unit: "rem" },
          }),
          ...(text("home.ctaBody").trim()
            ? [paragraphFromText(text("home.ctaBody"))]
            : []),
          buttonFromLabel(book, "/book"),
        ],
        1.5,
        { alignItems: [{ value: "center" }] },
      ),
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  return {
    hero: [hero],
    sections: [
      ...(rows.length ? [menu] : []),
      ...gallery,
      ...spotlight,
      ...story,
      closing,
    ],
  };
}
