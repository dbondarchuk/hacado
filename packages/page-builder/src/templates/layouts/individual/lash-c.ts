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
  sectionShell,
  splitColumns,
} from "../../section-helpers";
import { buttonFromLabel, headingFromText, paragraphFromText } from "../text";
import type { ResolvedLayoutService, WebsitePackDefinition } from "../types";
type TFn = I18nFn<undefined, undefined>;
// Both assets depict lash extensions, and were checked individually. They are examples, not before/after pairs.
const LASHES = "/pages/templates/photos/demo-lash-bc.jpg",
  STUDIO = "/pages/templates/photos/demo-lash-room.jpg";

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

export function composeLashC(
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

  const gallery = () =>
    ({
      type: "Lightbox",
      id: generateId(),
      data: {
        ...LightboxPropsDefaults,
        props: {
          ...LightboxPropsDefaults.props,
          children: [
            splitColumns(
              photo(LASHES, galleryTitle, 27),
              photo(STUDIO, galleryTitle, 27),
              1,
            ),
          ],
        },
      },
    }) as TEditorBlock;

  const gallerySection = sectionShell([
    headingFromText(galleryTitle, {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.7, unit: "rem" },
    }),
    gallery(),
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

  const intro = copy(true);
  const button =
    intro.data.props.children[intro.data.props.children.length - 1];

  button.data.style = {
    ...button.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "25 23% 10%" }],
    borderRadius: [{ value: { value: 0, unit: "px" } }],
  };

  const hero = [
    sectionShell([intro], {
      backgroundColor: [{ value: "25 23% 10%" }],
      padding: [
        {
          value: {
            top: { value: 5, unit: "rem" },
            bottom: { value: 5, unit: "rem" },
            left: { value: 1.5, unit: "rem" },
            right: { value: 1.5, unit: "rem" },
          },
        },
      ],
    }),
  ];

  const serviceItems = services.map((service) => {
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

  const menu = sectionShell(
    [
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
          props: { ...AccordionPropsDefaults.props, children: serviceItems },
        },
      },
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  return {
    hero,
    sections: [
      gallerySection,
      ...(services.length ? [menu] : []),

      ...(body1.trim() || body2.trim() ? [story] : []),
      closing,
    ],
  };
}
