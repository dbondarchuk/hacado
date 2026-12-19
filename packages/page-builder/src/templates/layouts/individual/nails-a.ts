import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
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
            value: { value: Math.min(height, 23), unit: "rem" },
            breakpoint: ["max-md"],
          },
        ],
        objectFit: [{ value: "cover" }],
      },
    },
  };
}

/** A nail artist's lookbook: bold cover, edit of real services and a clickable work wall. */
export function composeNailsA(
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

  const heading = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.3, unit: "rem" },
    lineHeight: { value: 1.04, unit: "" },
  });

  heading.data.style = {
    ...heading.data.style,
    fontSize: [
      { value: { value: 2.1, unit: "rem" } },
      { value: { value: 4.3, unit: "rem" }, breakpoint: ["md"] },
    ],
  };

  const intro = compositeContainer(
    [
      heading,
      ...(subtitle.trim()
        ? [paragraphFromText(subtitle, { textAlign: "left" })]
        : []),
      buttonFromLabel(book, "/book"),
    ],
    1.5,
    { alignItems: [{ value: "flex-start" }] },
  );

  const hero = [
    sectionShell([
      splitColumns(
        intro,
        image(pack.media.items[0]?.src || pack.media.generic, title, 38),
        4,
      ),
    ]),
  ];

  const rows = services.map((s) =>
    compositeContainer(
      [
        splitColumns(
          headingFromText(s.name, {
            level: "h3",
            textAlign: "left",
            fontFamily: "SECONDARY",
          }),
          compositeContainer(
            [
              ...(s.description?.trim()
                ? [paragraphFromText(s.description, { textAlign: "left" })]
                : []),
              buttonFromLabel(
                shared("learnMore"),
                s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book",
                "outline",
              ),
            ],
            0.65,
            { alignItems: [{ value: "flex-start" }] },
          ),
          2,
        ),
      ],
      0,
      {
        borderBottomStyle: [{ value: "solid" }],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        padding: [
          {
            value: {
              top: { value: 1, unit: "rem" },
              bottom: { value: 1, unit: "rem" },
              left: { value: 0, unit: "rem" },
              right: { value: 0, unit: "rem" },
            },
          },
        ],
      },
    ),
  );

  const menu = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 3, unit: "rem" },
    }),
    compositeContainer(rows, 0, {
      maxWidth: [{ value: { value: 58, unit: "rem" } }],
    }),
  ]);

  // Pack items 1–4 were visually reviewed: each depicts manicure work or care.
  const works = [pack.media.items[1], pack.media.items[2], pack.media.items[3]]
    .filter(Boolean)
    .map((item) => image(item.src, galleryTitle, 19));

  const gallery = sectionShell([
    headingFromText(galleryTitle, {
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
          children: [gridRow(works, { gapRem: 1 })],
        },
      },
    },
  ]);

  const first = services[0];
  const feature = first
    ? sectionShell([
        splitColumns(
          image(pack.media.items[4]?.src || pack.media.generic, first.name, 25),
          compositeContainer(
            [
              headingFromText(first.name, {
                level: "h2",
                textAlign: "left",
                fontFamily: "SECONDARY",
                titleFontSize: { value: 2.7, unit: "rem" },
              }),
              ...(first.description?.trim()
                ? [paragraphFromText(first.description, { textAlign: "left" })]
                : []),
              buttonFromLabel(
                shared("learnMore"),
                first.pageSlug
                  ? `/${first.pageSlug.replace(/^\/+/, "")}`
                  : "/book",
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

  const closing = sectionShell([
    compositeContainer(
      [
        headingFromText(text("home.ctaTitle"), {
          level: "h2",
          textAlign: "center",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 2.7, unit: "rem" },
        }),
        ...(text("home.ctaBody").trim()
          ? [paragraphFromText(text("home.ctaBody"))]
          : []),
        buttonFromLabel(book, "/book"),
      ],
      1.4,
      { alignItems: [{ value: "center" }] },
    ),
  ]);

  return {
    hero,
    sections: [
      ...(rows.length ? [menu] : []),
      gallery,
      ...(feature ? [feature] : []),

      ...(story ? [story] : []),
      closing,
    ],
  };
}
