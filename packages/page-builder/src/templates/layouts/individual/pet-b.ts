import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { AccordionItemPropsDefaults } from "../../../blocks/accordion-item";
import { AccordionPropsDefaults } from "../../../blocks/accordion/props.default";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { LightboxPropsDefaults } from "../../../blocks/lightbox/schema";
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

export function composePetB(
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
    book = text("home.bookCta"),
    label = text("home.galleryTitle");

  const url = (s: ResolvedLayoutService) =>
    s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";

  const intro = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3.7, unit: "rem" },
        lineHeight: { value: 1.08, unit: "" },
      }),
      ...(sub.trim() ? [paragraphFromText(sub, { textAlign: "left" })] : []),
      buttonFromLabel(book, "/book"),
    ],
    1.4,
    { alignItems: [{ value: "flex-start" }] },
  );

  const hero = [
    compositeContainer(
      [
        {
          ...intro,
          data: {
            ...intro.data,
            style: {
              ...intro.data.style,
              maxWidth: [{ value: { value: 34, unit: "rem" } }],
              backgroundColor: [{ value: COLORS.card.value }],
              borderRadius: [{ value: { value: 28, unit: "px" } }],
              padding: [
                {
                  value: {
                    top: { value: 2, unit: "rem" },
                    bottom: { value: 2, unit: "rem" },
                    left: { value: 2, unit: "rem" },
                    right: { value: 2, unit: "rem" },
                  },
                },
              ],
            },
          },
        },
      ],
      0,
      {
        ...imageBackgroundStyle(pack.media.generic, {
          opacity: 0,
          fullBleed: true,
        }),
        height: [
          { value: { value: 100, unit: "vh" } },
          { value: { value: 80, unit: "vh" }, breakpoint: ["max-md"] },
        ],
        minHeight: [{ value: { value: 68, unit: "vh" } }],
        justifyContent: [
          { value: "center" },
          { value: "flex-end", breakpoint: ["max-md"] },
        ],
        alignItems: [{ value: "flex-start" }],
        padding: [
          {
            value: {
              top: { value: 3, unit: "rem" },
              bottom: { value: 3, unit: "rem" },
              left: { value: 1.5, unit: "rem" },
              right: { value: 1.5, unit: "rem" },
            },
          },
        ],
      },
    ),
  ];

  const card = (s: ResolvedLayoutService, i: number) =>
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
    );

  const rows = services.map((s) => {
    const data = structuredClone(AccordionItemPropsDefaults());
    const a = data.props.title.children[0]?.data?.props?.children?.[0];
    if (a?.data?.props) (a.data.props as { text?: string }).text = s.name;
    const c = data.props.content.children[0];
    if (c?.data?.props) {
      (c.data.props as unknown as { children?: TEditorBlock[] }).children = [
        ...(s.description?.trim()
          ? [paragraphFromText(s.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(shared("learnMore"), url(s), "outline"),
      ];
    }

    return { type: "AccordionItem", id: generateId(), data };
  });

  const menu = sectionShell([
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
  ]);

  const imgs = [pack.media.items[1], pack.media.items[2], pack.media.items[3]]
    .filter(Boolean)
    .map((x) => photo(x.src, label, 20, 24));

  const gallery = sectionShell([
    headingFromText(label, {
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
            photo(first.imageUrl || pack.media.generic, title, 26, 60),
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
    sections: [
      ...(services.length ? [menu] : []),
      ...story,
      ...feature,
      ...(imgs.length ? [gallery] : []),

      close,
    ],
  };
}
