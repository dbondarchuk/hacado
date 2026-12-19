import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import {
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

/** A graphic coaching practice: high-contrast proposition and a numbered, readable program index. */
export function composeCoachC(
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

  const button = (caption: string, href: string, outline = false) => {
    const b = buttonFromLabel(caption, href);
    b.data.style = {
      ...b.data.style,
      backgroundColor: [{ value: outline ? "transparent" : "0 0% 100%" }],
      color: [{ value: outline ? "0 0% 100%" : "15 20% 10%" }],
      borderStyle: [{ value: "solid" }],
      borderWidth: [{ value: { value: 1, unit: "px" } }],
      borderColor: [{ value: "0 0% 100%" }],
      borderRadius: [{ value: { value: 0, unit: "px" } }],
    };

    return b;
  };

  const head = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    lightText: true,
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.5, unit: "rem" },
    lineHeight: { value: 1.02, unit: "" },
  });

  head.data.style = {
    ...head.data.style,
    fontSize: [
      { value: { value: 2.25, unit: "rem" } },
      { value: { value: 4.5, unit: "rem" }, breakpoint: ["md"] },
    ],
  };

  const intro = compositeContainer(
    [
      head,
      ...(sub.trim()
        ? [paragraphFromText(sub, { textAlign: "left", lightText: true })]
        : []),
      button(book, "/book"),
    ],
    1.5,
    {
      alignItems: [{ value: "flex-start" }],
      maxWidth: [{ value: { value: 50, unit: "rem" } }],
    },
  );

  const rail = gridRow(
    services.slice(0, 4).map((s, i) =>
      compositeContainer([button(s.name, destination(s), true)], 0.5, {
        alignItems: [{ value: "flex-start" }],
      }),
    ),
    { gapRem: 1.5, align: "flex-start" },
  );

  const hero = [
    sectionShell([intro, ...(services.length ? [rail] : [])], {
      backgroundColor: [{ value: "16 35% 14%" }],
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
      {
        alignItems: [{ value: "flex-start" }],
        backgroundColor: [{ value: "16 24% 22%" }],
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
    ),
  );

  const index = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 3, unit: "rem" },
    }),
    gridRow(rows, { gapRem: 2 }),
  ]);

  const first = services[0];
  const feature = first
    ? sectionShell([
        splitColumns(
          photo(pack.media.items[1]?.src || pack.media.generic, title, 25),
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
          4,
        ),
      ])
    : null;

  const end = sectionShell(
    [
      compositeContainer(
        [
          headingFromText(text("home.ctaTitle"), {
            level: "h2",
            textAlign: "center",
            lightText: true,
            fontFamily: "SECONDARY",
          }),
          button(book, "/book"),
        ],
        1.5,
        { alignItems: [{ value: "center" }] },
      ),
    ],
    { backgroundColor: [{ value: "16 35% 14%" }] },
  );

  return {
    hero,
    sections: [
      ...(rows.length ? [index] : []),
      ...(feature ? [feature] : []),

      end,
    ],
  };
}
