import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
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

export function composeClinicD(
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

  const copy = (light = false) =>
    compositeContainer(
      [
        headingFromText(title, {
          level: "h1",
          textAlign: "left",
          lightText: light,
          fontFamily: "SECONDARY",
          titleFontSize: { value: 3.8, unit: "rem" },
          lineHeight: { value: 1.08, unit: "" },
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
        maxWidth: [{ value: { value: 42, unit: "rem" } }],
      },
    );

  const entry = (s: ResolvedLayoutService) =>
    compositeContainer(
      [
        headingFromText(s.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 1.55, unit: "rem" },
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
              top: { value: 1.3, unit: "rem" },
              bottom: { value: 1.3, unit: "rem" },
              left: { value: 0, unit: "rem" },
              right: { value: 0, unit: "rem" },
            },
          },
        ],
        borderBottomStyle: [{ value: "solid" }],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomColor: [{ value: COLORS.border.value }],
      },
    );

  const serviceHeading = () =>
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    });

  const first = services[0];
  const feature = first
    ? sectionShell([
        splitColumns(photo(pack.media.generic, title, 26), entry(first), 4),
      ])
    : null;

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

  // A photo-first practice journal with a compact service directory.
  const hero = [
    sectionShell([photo(pack.media.generic, title, 29)]),
    sectionShell([copy()]),
  ];

  const menu = sectionShell([
    serviceHeading(),
    compositeContainer(
      services.slice(1).map((service) =>
        compositeContainer(
          [
            headingFromText(service.name, {
              level: "h3",
              textAlign: "left",
              fontFamily: "SECONDARY",
            }),
            ...(service.description?.trim()
              ? [
                  paragraphFromText(service.description, {
                    textAlign: "left",
                  }),
                ]
              : []),
            buttonFromLabel(shared("learnMore"), url(service), "outline"),
          ],
          1,
          { alignItems: [{ value: "flex-start" }] },
        ),
      ),
      1.5,
      { maxWidth: [{ value: { value: 48, unit: "rem" } }] },
    ),
  ]);

  return {
    hero,
    sections: [
      ...(feature ? [feature] : []),
      ...(services.length > 1 ? [menu] : []),

      ...(body1.trim() || body2.trim() ? [story] : []),
      closing,
    ],
  };
}
