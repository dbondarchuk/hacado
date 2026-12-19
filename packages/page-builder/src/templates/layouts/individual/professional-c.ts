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

export function composeProfessionalC(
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

  const whiteTitle = headingFromText(title, {
    level: "h1",
    textAlign: "center",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.5, unit: "rem" },
    lineHeight: { value: 1.05, unit: "" },
    lightText: true,
  });

  const cta = buttonFromLabel(book, "/book");
  cta.data.style = {
    ...cta.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "0 0% 8%" }],
    borderRadius: [{ value: { value: 0, unit: "px" } }],
  };

  const darkIntro = compositeContainer(
    [
      whiteTitle,
      ...(sub.trim()
        ? [paragraphFromText(sub, { textAlign: "center", lightText: true })]
        : []),
      cta,
    ],
    1.4,
    {
      alignItems: [{ value: "center" }],
      maxWidth: [{ value: { value: 54, unit: "rem" } }],
      alignSelf: [{ value: "center" }],
    },
  );

  const hero = [
    sectionShell([darkIntro], { backgroundColor: [{ value: "25 16% 9%" }] }),
  ];

  const item = (s: ResolvedLayoutService, i: number) =>
    compositeContainer(
      [
        splitColumns(
          compositeContainer(
            [
              headingFromText(s.name, {
                level: "h3",
                textAlign: "left",
                fontFamily: "SECONDARY",
              }),
            ],
            0.5,
          ),
          compositeContainer(
            [
              ...(s.description?.trim()
                ? [paragraphFromText(s.description, { textAlign: "left" })]
                : []),
              buttonFromLabel(shared("learnMore"), url(s), "outline"),
            ],
            1,
            { alignItems: [{ value: "flex-start" }] },
          ),
          3,
        ),
      ],
      0,
      {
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
        borderBottomStyle: [{ value: "solid" }],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomColor: [{ value: COLORS.border.value }],
      },
    );

  const menu = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 3, unit: "rem" },
    }),
    ...services.map(item),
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
              1.3,
              { alignItems: [{ value: "flex-start" }] },
            ),
            photo(
              first.imageUrl || pack.media.items[2]?.src || pack.media.generic,
              title,
              26,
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
    sections: [...(services.length ? [menu] : []), ...feature, ...story, close],
  };
}
