import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { AccordionItemPropsDefaults } from "../../../blocks/accordion-item";
import { AccordionPropsDefaults } from "../../../blocks/accordion/props.default";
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

export function composeSpaB(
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

  const intro = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3.6, unit: "rem" },
        lineHeight: { value: 1.08, unit: "" },
      }),
      ...(subtitle.trim()
        ? [paragraphFromText(subtitle, { textAlign: "left" })]
        : []),
      buttonFromLabel(book, "/book"),
    ],
    1.4,
    { alignItems: [{ value: "flex-start" }] },
  );

  const hero = [
    sectionShell([
      splitColumns(
        photo(pack.media.items[4]?.src || pack.media.generic, title, 32, 96),
        intro,
        5,
      ),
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

  const serviceAccordionItems = services.map((service) => {
    const data = structuredClone(AccordionItemPropsDefaults());
    const label = data.props.title.children[0]?.data?.props?.children?.[0];
    if (label?.data?.props) {
      (label.data.props as { text?: string }).text = service.name;
    }

    const content = data.props.content.children[0];
    if (content?.data?.props) {
      (
        content.data.props as unknown as { children?: TEditorBlock[] }
      ).children = [
        ...(service.description?.trim()
          ? [paragraphFromText(service.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(shared("learnMore"), url(service), "outline"),
      ];
    }

    return { type: "AccordionItem", id: generateId(), data };
  });

  const serviceAccordion = {
    type: "Accordion",
    id: generateId(),
    data: {
      ...AccordionPropsDefaults,
      props: {
        ...AccordionPropsDefaults.props,
        children: serviceAccordionItems,
      },
    },
  } as TEditorBlock;

  const list = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    serviceAccordion,
  ]);

  const imgs = [pack.media.items[1], pack.media.items[2], pack.media.items[3]]
    .filter(Boolean)
    .map((x) => photo(x.src, text("home.galleryTitle"), 20, 64));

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
            photo(pack.media.generic, title, 26, 80),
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
      ...story,
      ...(cards.length ? [list] : []),
      ...feature,
      ...(imgs.length ? [gallery] : []),

      close,
    ],
  };
}
