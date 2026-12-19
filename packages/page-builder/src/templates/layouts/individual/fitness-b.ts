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
  gridRow,
  sectionShell,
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
            value: { value: Math.min(height, 22), unit: "rem" },
            breakpoint: ["max-md"],
          },
        ],
        objectFit: [{ value: "cover" }],
        borderRadius: [{ value: { value: radius, unit: "px" } }],
      },
    },
  };
}

function destination(s: ResolvedLayoutService) {
  return s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";
}

/** Organic strength studio: photograph-led coaching, individual sessions and a training journal. */
export function composeFitnessB(
  pack: WebsitePackDefinition,
  t: TFn,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const text = (k: string) =>
    t(`builder.pageBuilder.pageTemplates.${pack.id}.${k}` as BaseAllKeys);

  const shared = (k: string) =>
    t(`builder.pageBuilder.pageTemplates.shared.${k}` as BaseAllKeys);

  const title = text("home.heroTitle"),
    sub = text("home.heroSubtitle"),
    book = text("home.bookCta"),
    label = text("home.galleryTitle");

  const heading = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    lightText: true,
    fontFamily: "SECONDARY",
    titleFontSize: { value: 3.6, unit: "rem" },
    lineHeight: { value: 1.1, unit: "" },
  });

  heading.data.style = {
    ...heading.data.style,
    fontSize: [
      { value: { value: 2.1, unit: "rem" } },
      { value: { value: 3.6, unit: "rem" }, breakpoint: ["md"] },
    ],
  };

  const heroButton = buttonFromLabel(book, "/book");
  heroButton.data.style = {
    ...heroButton.data.style,
    backgroundColor: [{ value: "0 0% 100%" }],
    color: [{ value: "120 15% 10%" }],
  };

  const intro = compositeContainer(
    [
      heading,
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
      ...imageBackgroundStyle(pack.media.items[2]?.src || pack.media.generic, {
        opacity: 65,
        fullBleed: true,
      }),
      backgroundBlendMode: [{ value: "multiply" }],
      height: [{ value: { value: 68, unit: "vh" } }],
      minHeight: [{ value: { value: 29, unit: "rem" } }],
      justifyContent: [{ value: "center" }],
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

  const rows = services.map((s) =>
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
        buttonFromLabel(shared("learnMore"), destination(s), "outline"),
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
        buttonFromLabel(shared("learnMore"), destination(service), "outline"),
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

  const index = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 2.8, unit: "rem" },
    }),
    serviceAccordion,
  ]);

  const photos = [pack.media.items[0], pack.media.items[1], pack.media.items[3]]
    .filter(Boolean)
    .map((x) => photo(x.src, label, 20, 22));

  const gallery = sectionShell([
    headingFromText(label, {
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
          children: [gridRow(photos, { gapRem: 1 })],
        },
      },
    },
  ]);

  const body = [text("about.body1"), text("about.body2")].filter((x) =>
    x.trim(),
  );

  const story = body.length
    ? sectionShell([
        headingFromText(text("about.title"), {
          level: "h2",
          textAlign: "left",
          fontFamily: "SECONDARY",
        }),
        ...body.map((x) => paragraphFromText(x, { textAlign: "left" })),
      ])
    : null;

  const end = sectionShell([
    compositeContainer(
      [
        headingFromText(text("home.ctaTitle"), {
          level: "h2",
          textAlign: "center",
          fontFamily: "SECONDARY",
        }),
        buttonFromLabel(book, "/book"),
      ],
      1.5,
      { alignItems: [{ value: "center" }] },
    ),
  ]);

  return {
    hero,
    sections: [
      ...(services.length ? [index] : []),
      gallery,

      ...(story ? [story] : []),
      end,
    ],
  };
}
