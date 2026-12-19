import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { AccordionItemPropsDefaults } from "../../../blocks/accordion-item";
import { AccordionPropsDefaults } from "../../../blocks/accordion/props.default";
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

export function composeProfessionalB(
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

  const intro = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3.8, unit: "rem" },
        lineHeight: { value: 1.08, unit: "" },
      }),
      ...(sub.trim() ? [paragraphFromText(sub, { textAlign: "left" })] : []),
      buttonFromLabel(book, "/book"),
    ],
    1.4,
    { alignItems: [{ value: "flex-start" }] },
  );

  const rows = services.map((s) => {
    const data = structuredClone(AccordionItemPropsDefaults());
    const textBlock = data.props.title.children[0]?.data?.props?.children?.[0];
    if (textBlock?.data?.props) {
      (textBlock.data.props as { text?: string }).text = s.name;
    }

    const panel = data.props.content.children[0];
    if (panel?.data?.props) {
      (panel.data.props as unknown as { children?: TEditorBlock[] }).children =
        [
          ...(s.description?.trim()
            ? [paragraphFromText(s.description, { textAlign: "left" })]
            : []),
          buttonFromLabel(shared("learnMore"), url(s), "outline"),
        ];
    }

    return { type: "AccordionItem", id: generateId(), data };
  });

  const menu = compositeContainer(
    [
      headingFromText(text("home.servicesTitle"), {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 2.8, unit: "rem" },
      }),
      {
        type: "Accordion",
        id: generateId(),
        data: {
          ...AccordionPropsDefaults,
          props: { ...AccordionPropsDefaults.props, children: rows },
        },
      },
    ],
    1,
    {
      backgroundColor: [{ value: COLORS.card.value }],
      borderRadius: [{ value: { value: 24, unit: "px" } }],
      padding: [
        {
          value: {
            top: { value: 1.5, unit: "rem" },
            bottom: { value: 1.5, unit: "rem" },
            left: { value: 1.5, unit: "rem" },
            right: { value: 1.5, unit: "rem" },
          },
        },
      ],
    },
  );

  const hero = [
    sectionShell([services.length ? splitColumns(intro, menu, 4) : intro]),
  ];

  const first = services[0];
  const feature = first
    ? [
        sectionShell([
          splitColumns(
            photo(
              first.imageUrl || pack.media.items[1]?.src || pack.media.generic,
              title,
              25,
              40,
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

  const second = services[1];
  const secondFeature = second
    ? [
        sectionShell([
          headingFromText(second.name, {
            level: "h2",
            textAlign: "left",
            fontFamily: "SECONDARY",
          }),
          ...(second.description?.trim()
            ? [paragraphFromText(second.description, { textAlign: "left" })]
            : []),
          buttonFromLabel(shared("learnMore"), url(second), "outline"),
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
    sections: [...story, ...feature, ...secondFeature, close],
  };
}
