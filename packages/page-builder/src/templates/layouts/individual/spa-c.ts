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

export function composeSpaC(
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

  const heroButton = buttonFromLabel(book, "/book");
  heroButton.data.style = {
    ...heroButton.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "25 32% 10%" }],
  };

  const intro = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        lightText: true,
        fontFamily: "SECONDARY",
        titleFontSize: { value: 4.2, unit: "rem" },
        lineHeight: { value: 1.08, unit: "" },
      }),
      ...(subtitle.trim()
        ? [paragraphFromText(subtitle, { textAlign: "left", lightText: true })]
        : []),
      heroButton,
    ],
    1.4,
    {
      alignItems: [{ value: "flex-start" }],
      maxWidth: [{ value: { value: 50, unit: "rem" } }],
    },
  );

  const hero = [
    sectionShell([intro], { backgroundColor: [{ value: "25 32% 10%" }] }),
    sectionShell([
      photo(pack.media.items[0]?.src || pack.media.generic, title, 24),
    ]),
  ];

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

  const list = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    compositeContainer(cards, 1.5, {
      maxWidth: [{ value: { value: 48, unit: "rem" } }],
    }),
  ]);

  const imgs = [pack.media.items[1], pack.media.items[2], pack.media.items[3]]
    .filter(Boolean)
    .map((x) => photo(x.src, text("home.galleryTitle"), 20, 0));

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
            photo(pack.media.items[5]?.src || pack.media.generic, title, 26),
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
      ...(cards.length ? [list] : []),
      ...feature,

      ...(imgs.length ? [gallery] : []),
      ...story,
      close,
    ],
  };
}
