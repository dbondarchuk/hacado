import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { imageBackgroundStyle } from "../../fluid-helpers";
import {
  COLORS,
  compositeContainer,
  gridRow,
  sectionShell,
  splitColumns,
} from "../../section-helpers";
import { buttonFromLabel, headingFromText, paragraphFromText } from "../text";
import type { ResolvedLayoutService, WebsitePackDefinition } from "../types";

const photo = (src: string, alt: string, h: number, r = 0): TEditorBlock => ({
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
          value: { value: Math.min(h, 20), unit: "rem" },
          breakpoint: ["max-md"],
        },
      ],
      objectFit: [{ value: "cover" }],
      borderRadius: [{ value: { value: r, unit: "px" } }],
    },
  },
});

export function composeProfessionalD(
  pack: WebsitePackDefinition,
  t: I18nFn<undefined, undefined>,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (p: string) =>
      t(`builder.pageBuilder.pageTemplates.${pack.id}.${p}` as BaseAllKeys),
    shared = (p: string) =>
      t(`builder.pageBuilder.pageTemplates.shared.${p}` as BaseAllKeys);

  const title = text("home.heroTitle"),
    sub = text("home.heroSubtitle"),
    book = text("home.bookCta");

  const url = (s: ResolvedLayoutService) =>
    s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";

  const heroButton = buttonFromLabel(book, "/book");
  heroButton.data.style = {
    ...heroButton.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "0 0% 8%" }],
  };

  const intro = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        lightText: true,
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3.8, unit: "rem" },
        lineHeight: { value: 1.08, unit: "" },
      }),
      ...(sub.trim()
        ? [paragraphFromText(sub, { textAlign: "left", lightText: true })]
        : []),
      heroButton,
    ],
    1.4,
    {
      alignItems: [{ value: "flex-start" }],
      maxWidth: [{ value: { value: 42, unit: "rem" } }],
    },
  );

  const hero = [
    compositeContainer([intro], 0, {
      ...imageBackgroundStyle(pack.media.items[5]?.src || pack.media.generic, {
        opacity: 65,
        fullBleed: true,
      }),
      backgroundBlendMode: [{ value: "multiply" }],
      height: [
        { value: { value: 90, unit: "vh" } },
        { value: { value: 75, unit: "vh" }, breakpoint: ["md"] },
      ],
      minHeight: [{ value: { value: 68, unit: "vh" } }],
      justifyContent: [{ value: "flex-end" }],
      padding: [
        {
          value: {
            top: { value: 4, unit: "rem" },
            bottom: { value: 4, unit: "rem" },
            left: { value: 2.5, unit: "rem" },
            right: { value: 2.5, unit: "rem" },
          },
        },
      ],
    }),
  ];

  const item = (s: ResolvedLayoutService, i: number) =>
    compositeContainer(
      [
        ...(s.imageUrl ? [photo(s.imageUrl, s.name, 13)] : []),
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
    );

  const menu = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    gridRow(services.map(item), { gapRem: 2, align: "flex-start" }),
  ]);

  const first = services[0];
  const feature = first
    ? [
        sectionShell([
          splitColumns(
            photo(
              first.imageUrl || pack.media.items[0]?.src || pack.media.generic,
              title,
              26,
            ),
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
              1.3,
              { alignItems: [{ value: "flex-start" }] },
            ),
            4,
          ),
        ]),
      ]
    : [];

  const body = [text("about.body1"), text("about.body2")].filter((x) =>
    x.trim(),
  );

  const story = body.length
    ? [
        sectionShell([
          headingFromText(text("about.title"), {
            level: "h2",
            textAlign: "left",
            fontFamily: "SECONDARY",
          }),
          ...body.map((x) => paragraphFromText(x, { textAlign: "left" })),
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
    sections: [...story, ...(services.length ? [menu] : []), ...feature, close],
  };
}
