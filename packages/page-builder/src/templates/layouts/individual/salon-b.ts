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
            value: { value: Math.min(19, height), unit: "rem" },
            breakpoint: ["max-md"],
          },
        ],
        objectFit: [{ value: "cover" }],
        borderRadius: [{ value: { value: radius, unit: "px" } }],
      },
    },
  };
}

export function composeSalonB(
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

  const heading = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "center",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3.7, unit: "rem" },
        lineHeight: { value: 1.09, unit: "" },
      }),
      ...(subtitle.trim() ? [paragraphFromText(subtitle)] : []),
      buttonFromLabel(book, "/book"),
    ],
    1.2,
    {
      maxWidth: [{ value: { value: 45, unit: "rem" } }],
      alignItems: [{ value: "center" }],
      alignSelf: [{ value: "center" }],
    },
  );

  const collage = compositeContainer(
    [
      photo(pack.media.items[6]?.src || pack.media.generic, title, 30, 72),
      photo(pack.media.items[1]?.src || pack.media.generic, title, 22, 72),
    ],
    1.5,
    {
      display: [{ value: "grid" }],
      gridTemplateColumns: [
        { value: "1fr" },
        { value: "minmax(0, 3fr) minmax(0, 2fr)", breakpoint: ["md"] },
      ],
      alignItems: [{ value: "center" }],
    },
  );

  const hero = [sectionShell([heading, collage])];
  const items = services.map((service) => {
    const data = structuredClone(AccordionItemPropsDefaults());
    const titleBlock = data.props.title.children[0];
    const textBlock = titleBlock?.data?.props?.children?.[0];
    if (textBlock?.data?.props) {
      (textBlock.data.props as { text?: string }).text = service.name;
    }

    const container = data.props.content.children[0];
    if (container?.data?.props) {
      (
        container.data.props as unknown as { children?: TEditorBlock[] }
      ).children = [
        ...(service.description?.trim()
          ? [paragraphFromText(service.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(shared("learnMore"), url(service), "outline"),
      ];
    }

    return { type: "AccordionItem", id: generateId(), data };
  });

  const serviceMenu = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "center",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.7, unit: "rem" },
    }),
    {
      type: "Accordion",
      id: generateId(),
      data: {
        ...AccordionPropsDefaults,
        props: { ...AccordionPropsDefaults.props, children: items },
      },
    },
  ]);

  const work = [pack.media.items[3], pack.media.items[1], pack.media.items[0]]
    .filter(Boolean)
    .map((item) => photo(item.src, text("home.galleryTitle"), 20, 24));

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
          children: [gridRow(work, { gapRem: 1 })],
        },
      },
    },
  ]);

  const first = services[0];
  const feature = first
    ? [
        sectionShell(
          [
            splitColumns(
              photo(pack.media.generic, title, 28, 40),
              compositeContainer(
                [
                  headingFromText(first.name, {
                    level: "h2",
                    textAlign: "left",
                    fontFamily: "SECONDARY",
                    titleFontSize: { value: 2.5, unit: "rem" },
                  }),
                  ...(first.description?.trim()
                    ? [
                        paragraphFromText(first.description, {
                          textAlign: "left",
                        }),
                      ]
                    : []),
                  buttonFromLabel(shared("learnMore"), url(first), "outline"),
                ],
                1.3,
                { alignItems: [{ value: "flex-start" }] },
              ),
              4,
            ),
          ],
          { backgroundColor: [{ value: COLORS.card.value }] },
        ),
      ]
    : [];

  const closing = sectionShell(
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
      ...(items.length ? [serviceMenu] : []),
      ...(work.length ? [gallery] : []),
      ...feature,

      closing,
    ],
  };
}
