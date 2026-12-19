import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { LightboxPropsDefaults } from "../../../blocks/lightbox/schema";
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

/** Bold strength club: dark typographic program ledger, large training images and direct booking. */
export function composeFitnessC(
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

  const button = (caption: string, href: string, outline = false) => {
    const b = buttonFromLabel(caption, href);
    b.data.style = {
      ...b.data.style,
      backgroundColor: [{ value: outline ? "transparent" : "0 0% 100%" }],
      color: [{ value: outline ? "0 0% 100%" : "0 0% 8%" }],
      borderStyle: [{ value: "solid" }],
      borderWidth: [{ value: { value: 1, unit: "px" } }],
      borderColor: [{ value: "0 0% 100%" }],
      borderRadius: [{ value: { value: 0, unit: "px" } }],
    };

    return b;
  };

  const heading = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    lightText: true,
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.8, unit: "rem" },
    lineHeight: { value: 1, unit: "" },
  });

  heading.data.style = {
    ...heading.data.style,
    fontSize: [
      { value: { value: 2.3, unit: "rem" } },
      { value: { value: 4.8, unit: "rem" }, breakpoint: ["md"] },
    ],
  };

  const intro = compositeContainer(
    [
      heading,
      ...(sub.trim()
        ? [paragraphFromText(sub, { textAlign: "left", lightText: true })]
        : []),
      button(book, "/book"),
    ],
    1.5,
    { alignItems: [{ value: "flex-start" }] },
  );

  const rail = compositeContainer(
    services.map((s) =>
      compositeContainer([button(s.name, destination(s), true)], 0.5, {
        alignItems: [{ value: "flex-start" }],
      }),
    ),
    1,
  );

  const hero = [
    sectionShell([services.length ? splitColumns(intro, rail, 5) : intro], {
      backgroundColor: [{ value: "20 12% 8%" }],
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
      { alignItems: [{ value: "flex-start" }] },
    ),
  );

  const index = sectionShell([
    headingFromText(text("home.servicesTitle"), {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 3, unit: "rem" },
    }),
    compositeContainer(rows, 2, {
      maxWidth: [{ value: { value: 48, unit: "rem" } }],
    }),
  ]);

  const photoBand = sectionShell([
    photo(pack.media.items[0]?.src || pack.media.generic, title, 30),
  ]);

  const shots = [pack.media.items[1], pack.media.items[2], pack.media.items[3]]
    .filter(Boolean)
    .map((x) => photo(x.src, label, 19));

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
          children: [gridRow(shots, { gapRem: 1 })],
        },
      },
    },
  ]);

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
    { backgroundColor: [{ value: "20 12% 8%" }] },
  );

  return {
    hero,
    sections: [photoBand, ...(rows.length ? [index] : []), gallery, end],
  };
}
