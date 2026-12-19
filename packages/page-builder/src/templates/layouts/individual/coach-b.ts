import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { AccordionItemPropsDefaults } from "../../../blocks/accordion-item";
import { AccordionPropsDefaults } from "../../../blocks/accordion/props.default";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import {
  compositeContainer,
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

/** A grounded coaching practice: conversational cover and expandable service menu. */
export function composeCoachB(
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
    book = text("home.bookCta");

  const head = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    fontFamily: "SECONDARY",
    titleFontSize: { value: 3.5, unit: "rem" },
    lineHeight: { value: 1.08, unit: "" },
  });

  head.data.style = {
    ...head.data.style,
    fontSize: [
      { value: { value: 2.1, unit: "rem" } },
      { value: { value: 3.5, unit: "rem" }, breakpoint: ["md"] },
    ],
  };

  const intro = compositeContainer(
    [
      head,
      ...(sub.trim() ? [paragraphFromText(sub, { textAlign: "left" })] : []),
      buttonFromLabel(book, "/book"),
    ],
    1.5,
    { alignItems: [{ value: "flex-start" }] },
  );

  const hero = [
    sectionShell([
      splitColumns(photo(pack.media.generic, title, 34, 80), intro, 4),
    ]),
  ];

  const items = services.map((s) => {
    const data = structuredClone(AccordionItemPropsDefaults());
    const child = data.props.title.children[0]?.data?.props?.children?.[0];
    if (child?.data?.props) {
      (child.data.props as { text?: string }).text = s.name;
    }

    const container = data.props.content.children[0];
    if (container?.data?.props) {
      (
        container.data.props as unknown as { children?: TEditorBlock[] }
      ).children = [
        ...(s.description?.trim()
          ? [paragraphFromText(s.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(shared("learnMore"), destination(s), "outline"),
      ];
    }

    return { type: "AccordionItem", id: generateId(), data };
  });

  const index = sectionShell([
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
        props: { ...AccordionPropsDefaults.props, children: items },
      },
    },
  ]);

  const first = services[0];
  const feature = first
    ? sectionShell([
        splitColumns(
          compositeContainer(
            [
              headingFromText(first.name, {
                level: "h2",
                textAlign: "left",
                fontFamily: "SECONDARY",
              }),
              ...(first.description?.trim()
                ? [paragraphFromText(first.description, { textAlign: "left" })]
                : []),
              buttonFromLabel(
                shared("learnMore"),
                destination(first),
                "outline",
              ),
            ],
            1.3,
            { alignItems: [{ value: "flex-start" }] },
          ),
          photo(
            pack.media.items[2]?.src || pack.media.generic,
            first.name,
            24,
            32,
          ),
          4,
        ),
      ])
    : null;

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
      ...(items.length ? [index] : []),
      ...(feature ? [feature] : []),

      ...(story ? [story] : []),
      end,
    ],
  };
}
