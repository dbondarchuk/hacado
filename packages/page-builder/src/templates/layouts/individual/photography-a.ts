import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { LightboxPropsDefaults } from "../../../blocks/lightbox/schema";
import {
  compositeContainer,
  sectionShell,
  splitColumns,
  withBlockStyle,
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
            value: { value: Math.min(height, 22), unit: "rem" },
            breakpoint: ["max-md"],
          },
        ],
        objectFit: [{ value: "cover" }],
      },
    },
  };
}

/** A photographer's contact sheet: restrained masthead, clickable imagery and a session index. */
export function composePhotographyA(
  pack: WebsitePackDefinition,
  t: TFn,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.${pack.id}.${part}` as BaseAllKeys);

  const shared = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.shared.${part}` as BaseAllKeys);

  const book = text("home.bookCta"),
    title = text("home.heroTitle"),
    subtitle = text("home.heroSubtitle");

  const headline = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 3.6, unit: "rem" },
    lineHeight: { value: 1.08, unit: "" },
  });

  const introduction = compositeContainer(
    [
      ...(subtitle.trim()
        ? [paragraphFromText(subtitle, { textAlign: "left" })]
        : []),
      buttonFromLabel(book, "/book"),
    ],
    1.2,
    { alignItems: [{ value: "flex-start" }] },
  );

  const galleryLabel = text("home.galleryTitle");
  // Existing pack images 1–3 were individually checked: contact prints, a photographer on location, and a camera portrait.
  const sources = [
    pack.media.items[1],
    pack.media.items[2],
    pack.media.items[3],
  ].filter(Boolean);

  const galleryImages = sources.map((item, i) =>
    image(item.src, galleryLabel, i === 0 ? 34 : 16.5),
  );

  const galleryLayout =
    galleryImages.length === 3
      ? splitColumns(
          galleryImages[0],
          compositeContainer([galleryImages[1], galleryImages[2]], 1),
          1,
        )
      : compositeContainer(galleryImages, 1);

  const contactSheet: TEditorBlock = {
    type: "Lightbox",
    id: generateId(),
    data: {
      ...LightboxPropsDefaults,
      props: { ...LightboxPropsDefaults.props, children: [galleryLayout] },
    },
  };

  const hero = [
    sectionShell([
      splitColumns(headline, introduction, 5),
      image(pack.media.generic, title, 22),
    ]),
  ];

  const gallery = sectionShell([
    headingFromText(galleryLabel, {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.6, unit: "rem" },
    }),
    contactSheet,
  ]);

  const rows = services.map((service, i) =>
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
      0.75,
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
        borderBottomStyle: [{ value: "solid" }],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomColor: [{ value: "220 10% 70%" }],
      },
    ),
  );

  const index = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    compositeContainer(rows, 0, {
      maxWidth: [{ value: { value: 48, unit: "rem" } }],
    }),
  ]);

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

  const closing = sectionShell([
    withBlockStyle(
      compositeContainer(
        [
          headingFromText(text("home.ctaTitle"), {
            level: "h2",
            textAlign: "center",
            fontFamily: "SECONDARY",
            titleFontSize: { value: 2.8, unit: "rem" },
          }),
          ...(text("home.ctaBody").trim()
            ? [paragraphFromText(text("home.ctaBody"))]
            : []),
          buttonFromLabel(book, "/book"),
        ],
        1.4,
      ),
      { alignItems: [{ value: "center" }] },
    ),
  ]);

  return {
    hero,
    sections: [
      gallery,
      ...(rows.length ? [index] : []),

      ...(story ? [story] : []),
      closing,
    ],
  };
}
