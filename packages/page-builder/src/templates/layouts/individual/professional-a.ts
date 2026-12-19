import type { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import type { I18nFn } from "@hacado/i18n";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { CarouselPropsDefaults } from "../../../blocks/carousel/schema";
import { ImagePropsDefaults } from "../../../blocks/image/schema";
import {
  compositeContainer,
  sectionShell,
  splitColumns,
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
          { value: { value: 29, unit: "rem" } },
          { value: { value: 19, unit: "rem" }, breakpoint: ["max-md"] },
        ],
        objectFit: [{ value: "cover" }],
      },
    },
  };
}

function url(s: ResolvedLayoutService) {
  return s.pageSlug ? `/${s.pageSlug.replace(/^\/+/, "")}` : "/book";
}

function lightButton(
  label: string,
  href: string,
  outline = false,
): TEditorBlock {
  const b = buttonFromLabel(label, href);
  b.data.style = {
    ...b.data.style,
    backgroundColor: [{ value: outline ? "transparent" : "0 0% 100%" }],
    color: [{ value: outline ? "0 0% 100%" : "160 20% 10%" }],
    borderStyle: [{ value: "solid" }],
    borderWidth: [{ value: { value: 1, unit: "px" } }],
    borderColor: [{ value: "0 0% 100%" }],
    borderRadius: [{ value: { value: 4, unit: "px" } }],
  };

  return b;
}

/** An advisory firm's desk: dark index masthead, service ledger, focused consultation. */
export function composeProfessionalA(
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

  const heading = headingFromText(title, {
    level: "h1",
    textAlign: "left",
    lightText: true,
    fontFamily: "SECONDARY",
    titleFontSize: { value: 4.2, unit: "rem" },
    lineHeight: { value: 1.05, unit: "" },
  });

  heading.data.style = {
    ...heading.data.style,
    fontSize: [
      { value: { value: 1.9, unit: "rem" } },
      { value: { value: 3.4, unit: "rem" }, breakpoint: ["md"] },
    ],
  };

  const intro = compositeContainer(
    [
      heading,
      ...(subtitle.trim()
        ? [paragraphFromText(subtitle, { textAlign: "left", lightText: true })]
        : []),
      lightButton(book, "/book"),
    ],
    1.6,
    { alignItems: [{ value: "flex-start" }] },
  );

  const rail = compositeContainer(
    services.slice(0, 4).map((s, i) =>
      compositeContainer([lightButton(s.name, url(s), true)], 0.5, {
        alignItems: [{ value: "flex-start" }],
      }),
    ),
    1.1,
  );

  const hero = [
    sectionShell([services.length ? splitColumns(intro, rail, 5) : intro], {
      backgroundColor: [{ value: "165 23% 10%" }],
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

  const cards = services.map((s, i) =>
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
      0.9,
      {
        alignItems: [{ value: "flex-start" }],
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
        borderTopStyle: [{ value: "solid" }],
        borderTopWidth: [{ value: { value: 1, unit: "px" } }],
        borderTopColor: [{ value: "160 8% 70%" }],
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
    {
      type: "Carousel",
      id: generateId(),
      data: {
        ...CarouselPropsDefaults(),
        props: {
          ...CarouselPropsDefaults().props,
          autoPlay: null,
          loop: false,
          navigation: true,
          navigationPlacement: "below",
          children: cards,
        },
        style: {
          ...CarouselPropsDefaults().style,
          carouselChildrenItemsPerSlide: [
            { value: 1 },
            { value: 2, breakpoint: ["md"] },
          ],
        },
      },
    },
  ]);

  const first = services[0];
  const feature = first
    ? sectionShell([
        splitColumns(
          image(pack.media.generic, title),
          compositeContainer(
            [
              headingFromText(first.name, {
                level: "h2",
                textAlign: "left",
                fontFamily: "SECONDARY",
                titleFontSize: { value: 2.7, unit: "rem" },
              }),
              ...(first.description?.trim()
                ? [paragraphFromText(first.description, { textAlign: "left" })]
                : []),
              buttonFromLabel(shared("learnMore"), url(first), "outline"),
            ],
            1.3,
            { alignItems: [{ value: "flex-start" }] },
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

  const closing = sectionShell(
    [
      compositeContainer(
        [
          headingFromText(text("home.ctaTitle"), {
            level: "h2",
            textAlign: "center",
            lightText: true,
            fontFamily: "SECONDARY",
            titleFontSize: { value: 2.7, unit: "rem" },
          }),
          ...(text("home.ctaBody").trim()
            ? [paragraphFromText(text("home.ctaBody"), { lightText: true })]
            : []),
          lightButton(book, "/book"),
        ],
        1.4,
        { alignItems: [{ value: "center" }] },
      ),
    ],
    { backgroundColor: [{ value: "165 23% 10%" }] },
  );

  return {
    hero,
    sections: [
      ...(cards.length ? [index] : []),
      ...(feature ? [feature] : []),

      ...(story ? [story] : []),
      closing,
    ],
  };
}
