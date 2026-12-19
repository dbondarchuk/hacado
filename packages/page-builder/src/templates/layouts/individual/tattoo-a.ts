import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import { LightboxPropsDefaults } from "../../../blocks/lightbox/schema";
import {
  compositeContainer,
  sectionShell,
  splitColumns,
  withBlockStyle,
} from "../../section-helpers";
import { buttonFromLabel, headingFromText, paragraphFromText } from "../text";
import type { ResolvedLayoutService, WebsitePackDefinition } from "../types";

type TFn = I18nFn<undefined, undefined>;

function image(src: string, alt: string): TEditorBlock {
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
          { value: { value: 37, unit: "rem" } },
          { value: { value: 23, unit: "rem" }, breakpoint: ["max-md"] },
        ],
        objectFit: [{ value: "cover" }],
      },
    },
  };
}

/** An ink-and-paper studio journal: photographic cover, ruled service index, studio story. */
export function composeTattooA(
  pack: WebsitePackDefinition,
  t: TFn,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const key = (part: string) =>
    `builder.pageBuilder.pageTemplates.${pack.id}.${part}` as BaseAllKeys;

  const title = t(key("home.heroTitle"));
  const book = t(key("home.bookCta"));
  const primary = buttonFromLabel(book, "/book");
  primary.data.style = {
    ...primary.data.style,
    backgroundColor: [{ value: "38 25% 90%" }],
    color: [{ value: "30 8% 9%" }],
    borderRadius: [{ value: { value: 0, unit: "px" } }],
  };

  const intro = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        lightText: true,
        fontFamily: "SECONDARY",
        titleFontSize: { value: 4.1, unit: "rem" },
        lineHeight: { value: 1.02, unit: "" },
      }),
      paragraphFromText(t(key("home.heroSubtitle")), {
        textAlign: "left",
        lightText: true,
      }),
      primary,
    ],
    1.5,
    {
      alignItems: [{ value: "flex-start" }],
      maxWidth: [{ value: { value: 42, unit: "rem" } }],
      padding: [
        {
          value: {
            top: { value: 3, unit: "rem" },
            bottom: { value: 3, unit: "rem" },
            left: { value: 2, unit: "rem" },
            right: { value: 2, unit: "rem" },
          },
        },
      ],
    },
  );

  const hero = [
    sectionShell([intro], {
      backgroundColor: [{ value: "30 8% 9%" }],
      padding: [
        {
          value: {
            top: { value: 2, unit: "rem" },
            bottom: { value: 0, unit: "rem" },
            left: { value: 1.5, unit: "rem" },
            right: { value: 1.5, unit: "rem" },
          },
        },
      ],
    }),
    sectionShell([image(pack.media.generic, title)], {
      backgroundColor: [{ value: "30 8% 9%" }],
      padding: [
        {
          value: {
            top: { value: 0, unit: "rem" },
            bottom: { value: 2, unit: "rem" },
            left: { value: 1.5, unit: "rem" },
            right: { value: 1.5, unit: "rem" },
          },
        },
      ],
    }),
  ];

  const rows = services.map((service) => {
    const name = headingFromText(service.name, {
      level: "h3",
      textAlign: "left",
      fontFamily: "SECONDARY",
    });

    const copy = compositeContainer(
      [
        ...(service.description?.trim()
          ? [paragraphFromText(service.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(
          t(
            "builder.pageBuilder.pageTemplates.shared.learnMore" as BaseAllKeys,
          ),
          service.pageSlug
            ? `/${service.pageSlug.replace(/^\/+/, "")}`
            : "/book",
          "outline",
        ),
      ],
      1,
      { alignItems: [{ value: "flex-start" }] },
    );

    return compositeContainer([name, copy], 0.75, {
      padding: [
        {
          value: {
            top: { value: 1.5, unit: "rem" },
            bottom: { value: 1.5, unit: "rem" },
            left: { value: 0, unit: "rem" },
            right: { value: 0, unit: "rem" },
          },
        },
      ],
      borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
      borderBottomStyle: [{ value: "solid" }],
      borderBottomColor: [{ value: "30 10% 70%" }],
    });
  });

  const list = sectionShell(
    [
      headingFromText(t(key("home.servicesTitle")), {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3, unit: "rem" },
      }),
      compositeContainer(rows, 0, {
        maxWidth: [{ value: { value: 52, unit: "rem" } }],
      }),
    ],
    { backgroundColor: [{ value: "40 20% 94%" }] },
  );

  // These two existing pack images have been checked: both show tattoo work.
  const galleryTitle = t(key("home.galleryTitle"));
  const gallery = sectionShell([
    headingFromText(galleryTitle, {
      level: "h2",
      textAlign: "left",
      fontFamily: "SECONDARY",
      titleFontSize: { value: 3, unit: "rem" },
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
              image(pack.media.after || pack.media.generic, galleryTitle),
              image(pack.media.before || pack.media.generic, galleryTitle),
              1,
            ),
          ],
        },
      },
    },
  ]);

  const body1 = t(key("about.body1"));
  const body2 = t(key("about.body2"));
  const story = sectionShell([
    splitColumns(
      headingFromText(t(key("about.title")), {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 2.8, unit: "rem" },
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
        1.3,
        { alignItems: [{ value: "flex-start" }] },
      ),
      4,
    ),
  ]);

  const end = sectionShell([
    withBlockStyle(
      compositeContainer(
        [
          headingFromText(t(key("home.ctaTitle")), {
            level: "h2",
            textAlign: "center",
            fontFamily: "SECONDARY",
            titleFontSize: { value: 3, unit: "rem" },
          }),
          buttonFromLabel(book, "/book"),
        ],
        1.5,
      ),
      { alignItems: [{ value: "center" }] },
    ),
  ]);

  return {
    hero,
    sections: [
      ...(rows.length ? [list] : []),
      gallery,

      ...(body1.trim() || body2.trim() ? [story] : []),
      end,
    ],
  };
}
