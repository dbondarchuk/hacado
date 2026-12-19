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
  compositeContainer,
  sectionShell,
  splitColumns,
} from "../../section-helpers";
import { PACK_MEDIA } from "../media";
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

export function composePhotographyD(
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

  // Verified representative portrait/editorial and event images from the photography media catalog.
  const portrait = PACK_MEDIA.photography_d.items;
  const event = PACK_MEDIA.photography_c.items[2].src;
  const mkCopy = (light = false) =>
    compositeContainer(
      [
        headingFromText(title, {
          level: "h1",
          textAlign: "left",
          lightText: light,
          fontFamily: "SECONDARY",
          titleFontSize: { value: 4, unit: "rem" },
          lineHeight: { value: 1.05, unit: "" },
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
        maxWidth: [{ value: { value: 40, unit: "rem" } }],
      },
    );

  const urls = (s: ResolvedLayoutService) =>
    s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";

  const accordionItems = services.map((service) => {
    const data = structuredClone(AccordionItemPropsDefaults());
    const titleBlock = data.props.title.children[0]?.data?.props?.children?.[0];
    if (titleBlock?.data?.props) {
      (titleBlock.data.props as { text?: string }).text = service.name;
    }

    const content = data.props.content.children[0];
    if (content?.data?.props) {
      (
        content.data.props as unknown as { children?: TEditorBlock[] }
      ).children = [
        ...(service.description?.trim()
          ? [paragraphFromText(service.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(shared("learnMore"), urls(service), "outline"),
      ];
    }

    return { type: "AccordionItem", id: generateId(), data };
  });

  const gallery = (srcs: string[]) =>
    sectionShell([
      headingFromText(galleryTitle, {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 2.8, unit: "rem" },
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
                photo(srcs[0], galleryTitle, 32),
                compositeContainer(
                  [
                    photo(srcs[1], galleryTitle, 15.5),
                    photo(srcs[2], galleryTitle, 15.5),
                  ],
                  1,
                ),
                1,
              ),
            ],
          },
        },
      },
    ]);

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

  const intro = mkCopy(true);
  const b = intro.data.props.children[intro.data.props.children.length - 1];
  b.data.style = {
    ...b.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "0 0% 8%" }],
  };

  const hero = [
    compositeContainer([intro], 0, {
      ...imageBackgroundStyle(portrait[2].src, {
        opacity: 65,
        fullBleed: true,
      }),
      backgroundBlendMode: [{ value: "multiply" }],
      height: [
        { value: { value: 90, unit: "vh" } },
        { value: { value: 80, unit: "vh" }, breakpoint: ["md"] },
      ],
      minHeight: [{ value: { value: 80, unit: "vh" } }],
      justifyContent: [{ value: "flex-end" }],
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
    }),
  ];

  const collection = gallery([portrait[0].src, portrait[1].src, event]);
  const menu = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
    }),
    {
      type: "Accordion",
      id: generateId(),
      data: {
        ...AccordionPropsDefaults,
        props: { ...AccordionPropsDefaults.props, children: accordionItems },
      },
    },
  ]);

  return {
    hero,
    sections: [
      ...(services.length ? [menu] : []),
      collection,

      ...(body1.trim() || body2.trim() ? [story] : []),
      closing,
    ],
  };
}
