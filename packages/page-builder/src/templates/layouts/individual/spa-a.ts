import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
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

function image(src: string, alt: string, height: number): TEditorBlock {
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
          { value: { value: 23, unit: "rem" }, breakpoint: ["max-md"] },
        ],
        objectFit: [{ value: "cover" }],
        borderRadius: [{ value: { value: 2, unit: "px" } }],
      },
    },
  };
}

/** A quiet spa journal: image-led introduction, ritual index and personal story. */
export function composeSpaA(
  pack: WebsitePackDefinition,
  t: TFn,
  services: ResolvedLayoutService[],
): { hero: TEditorBlock[]; sections: TEditorBlock[] } {
  const copy = (part: string) =>
    t(`builder.pageBuilder.pageTemplates.${pack.id}.${part}` as BaseAllKeys);

  const learn = t(
    "builder.pageBuilder.pageTemplates.shared.learnMore" as BaseAllKeys,
  );

  const book = copy("home.bookCta");
  const title = copy("home.heroTitle");
  const subtitle = copy("home.heroSubtitle");
  const heroText = compositeContainer(
    [
      headingFromText(title, {
        level: "h1",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3.5, unit: "rem" },
        lineHeight: { value: 1.08, unit: "" },
      }),
      ...(subtitle.trim()
        ? [paragraphFromText(subtitle, { textAlign: "left" })]
        : []),
      buttonFromLabel(book, "/book"),
    ],
    1.6,
    {
      alignItems: [{ value: "flex-start" }],
      maxWidth: [{ value: { value: 31, unit: "rem" } }],
    },
  );

  const heroImage = image(pack.media.generic, title, 30);
  heroImage.data.style = {
    ...heroImage.data.style,
    width: [
      { value: { value: 100, unit: "%" } },
      { value: { value: 82, unit: "%" }, breakpoint: ["md"] },
    ],
    alignSelf: [{ value: "flex-end" }],
  };

  const hero = [sectionShell([heroText, heroImage])];

  const rows = services.map((service) => {
    const url = service.pageSlug
      ? `/${service.pageSlug.replace(/^\/+/, "")}`
      : "/book";

    return compositeContainer(
      [
        headingFromText(service.name, {
          level: "h3",
          textAlign: "left",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 1.7, unit: "rem" },
        }),
        ...(service.description?.trim()
          ? [paragraphFromText(service.description, { textAlign: "left" })]
          : []),
        buttonFromLabel(learn, url, "outline"),
      ],
      0.8,
      {
        alignItems: [{ value: "flex-start" }],
        borderBottomStyle: [{ value: "solid" }],
        borderBottomWidth: [{ value: { value: 1, unit: "px" } }],
        borderBottomColor: [{ value: COLORS.border.value }],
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
      },
    );
  });

  const servicesTitle = copy("home.servicesTitle");
  const servicesBody = copy("home.servicesBody");
  const index = sectionShell(
    [
      headingFromText(servicesTitle, {
        level: "h2",
        textAlign: "left",
        fontFamily: "SECONDARY",
        titleFontSize: { value: 3, unit: "rem" },
      }),
      ...(servicesBody.trim()
        ? [paragraphFromText(servicesBody, { textAlign: "left" })]
        : []),
      compositeContainer(rows, 0, {
        maxWidth: [{ value: { value: 52, unit: "rem" } }],
      }),
    ],
    { backgroundColor: [{ value: COLORS.card.value }] },
  );

  const storyTitle = copy("about.title");
  const story1 = copy("about.body1");
  const story2 = copy("about.body2");
  const story = sectionShell([
    splitColumns(
      compositeContainer(
        [
          headingFromText(storyTitle, {
            level: "h2",
            textAlign: "left",
            fontFamily: "SECONDARY",
            titleFontSize: { value: 2.7, unit: "rem" },
          }),
          ...(story1.trim()
            ? [paragraphFromText(story1, { textAlign: "left" })]
            : []),
          ...(story2.trim()
            ? [paragraphFromText(story2, { textAlign: "left" })]
            : []),
          buttonFromLabel(book, "/book"),
        ],
        1.4,
        { alignItems: [{ value: "flex-start" }] },
      ),
      image(pack.media.items[5]?.src || pack.media.generic, storyTitle, 28),
      4,
    ),
  ]);

  const seenImages = new Set<string>();
  const illustratedServices = services
    .filter((service) => {
      if (!service.imageUrl || seenImages.has(service.imageUrl)) return false;

      seenImages.add(service.imageUrl);
      return true;
    })
    .slice(0, 3);

  const gallery = sectionShell([
    headingFromText(copy("home.galleryTitle"), {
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
          children: [
            gridRow(
              illustratedServices.map((service) =>
                compositeContainer(
                  [
                    image(service.imageUrl!, service.name, 22),
                    headingFromText(service.name, {
                      level: "h3",
                      textAlign: "left",
                      fontFamily: "SECONDARY",
                    }),
                    buttonFromLabel(
                      learn,
                      service.pageSlug
                        ? `/${service.pageSlug.replace(/^\/+/, "")}`
                        : "/book",
                      "outline",
                    ),
                  ],
                  0.8,
                  { alignItems: [{ value: "flex-start" }] },
                ),
              ),
              { gapRem: 2 },
            ),
          ],
        },
      },
    },
  ]);

  const closing = sectionShell([
    compositeContainer(
      [
        headingFromText(copy("home.ctaTitle"), {
          level: "h2",
          textAlign: "center",
          fontFamily: "SECONDARY",
          titleFontSize: { value: 2.7, unit: "rem" },
        }),
        ...(copy("home.ctaBody").trim()
          ? [paragraphFromText(copy("home.ctaBody"))]
          : []),
        buttonFromLabel(book, "/book"),
      ],
      1.3,
      { alignItems: [{ value: "center" }] },
    ),
  ]);

  return {
    hero,
    sections: [
      ...(services.length ? [index] : []),
      ...(illustratedServices.length ? [gallery] : []),
      ...(story1.trim() || story2.trim() ? [story] : []),
      closing,
    ],
  };
}
