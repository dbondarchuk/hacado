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

export function composeHomeServicesC(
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

  const h = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.1, unit: "rem" },
    lightText: true,
  });

  h.data.style = {
    ...h.data.style,
    maxWidth: [{ value: { value: 50, unit: "rem" } }],
  };

  const b = buttonFromLabel(book, "/book");
  b.data.style = {
    ...b.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "0 0% 8%" }],
    borderRadius: [{ value: { value: 0, unit: "px" } }],
  };

  const hero = [
    compositeContainer(
      [
        h,
        ...(sub.trim()
          ? [paragraphFromText(sub, { textAlign: "left", lightText: true })]
          : []),
        b,
      ],
      1.4,
      {
        ...imageBackgroundStyle(pack.media.generic, {
          opacity: 68,
          fullBleed: true,
        }),
        height: [],
        backgroundBlendMode: [{ value: "multiply" }],
        minHeight: [{ value: { value: 78, unit: "vh" } }],
        justifyContent: [{ value: "center" }],
        alignItems: [{ value: "flex-start" }],
        padding: [
          {
            value: {
              top: { value: 4, unit: "rem" },
              bottom: { value: 4, unit: "rem" },
              left: { value: 2, unit: "rem" },
              right: { value: 2, unit: "rem" },
            },
          },
        ],
      },
    ),
  ];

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

  const first = services[0];
  const feature = first
    ? [
        sectionShell([
          splitColumns(
            photo(pack.media.items[4]?.src || pack.media.generic, title, 26),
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

  const galleryTitle = text("home.galleryTitle");
  const gallery = sectionShell([
    headingFromText(galleryTitle, {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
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
              photo(
                pack.media.items[0]?.src || pack.media.generic,
                galleryTitle,
                22,
              ),
              photo(
                pack.media.items[2]?.src || pack.media.generic,
                galleryTitle,
                22,
              ),
              1,
            ),
          ],
        },
      },
    },
  ]);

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
      ...feature,
      gallery,

      ...story,
      close,
    ],
  };
}
