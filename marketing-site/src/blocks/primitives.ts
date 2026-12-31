/** Text, layout, and button primitives. */
import {
  assetUrl,
  block,
  C,
  emptyPad,
  gap,
  pad,
  radius,
  size,
  sv,
} from "./core";

export function inlineText(text: string, style: Record<string, unknown> = {}) {
  return block("InlineText", {
    props: { text },
    style,
  });
}

export function inlineContainer(
  children: unknown[],
  style: Record<string, unknown> = {},
) {
  return block("InlineContainer", {
    style: {
      padding: emptyPad,
      display: sv("inline-flex"),
      flexDirection: sv("row"),
      alignItems: sv("center"),
      ...style,
    },
    props: { children },
  });
}

export function heading(
  level: "h1" | "h2" | "h3" | "h4",
  text: string,
  style: Record<string, unknown> = {},
  additionalChildren: unknown[] = [],
  inlineContainerStyle: Record<string, unknown> = {},
) {
  return block("Heading", {
    props: {
      level,
      children: [
        inlineContainer(
          [inlineText(text), ...additionalChildren],
          inlineContainerStyle,
        ),
      ],
    },
    style: {
      fontFamily: sv("PRIMARY"),
      fontWeight: sv("500"),
      letterSpacing: sv({ value: -0.035, unit: "rem" }),
      textAlign: sv("left"),
      ...style,
    },
  });
}

export function text(body: string, style: Record<string, unknown> = {}) {
  return block("Text", {
    props: {
      value: [{ type: "paragraph", content: [{ text: body }] }],
    },
    style: {
      padding: emptyPad,
      fontSize: size(0.95),
      lineHeight: sv({ value: 1.7, unit: "" }),
      ...style,
    },
  });
}

export function texts(
  paragraphs: string[],
  style: Record<string, unknown> = {},
) {
  return block("Text", {
    props: {
      value: paragraphs.map((p) => ({
        type: "paragraph",
        content: [{ text: p }],
      })),
    },
    style: {
      padding: emptyPad,
      fontSize: size(0.95),
      lineHeight: sv({ value: 1.7, unit: "" }),
      ...style,
    },
  });
}

export function icon(name: string, style: Record<string, unknown> = {}) {
  return block("Icon", {
    props: { icon: name },
    style: {
      display: sv("inline-block"),
      width: size(1),
      height: size(1),
      fill: sv("transparent"),
      flexShrink: sv("0"),
      ...style,
    },
  });
}

const selfHover = [
  { state: "hover" as const, target: { type: "self" as const } },
];
const selfHoverFocus = [
  { state: "hover" as const, target: { type: "self" as const } },
  { state: "focus" as const, target: { type: "self" as const } },
];

/** Diagonal arrow drawn as an icon, so phones do not substitute an emoji. */
export function arrowIcon(style: Record<string, unknown> = {}) {
  return icon("arrow-up-right", {
    width: size(0.7),
    height: size(0.7),
    ...style,
  });
}

export function arrowRightIcon(style: Record<string, unknown> = {}) {
  return icon("arrow-right", {
    width: size(0.85),
    height: size(0.85),
    ...style,
  });
}

export function spacer(heightRem = 1) {
  return block("Spacer", {
    style: {
      height: size(heightRem),
      display: sv("block"),
    },
    props: {},
  });
}

export function container(
  children: unknown[],
  style: Record<string, unknown> = {},
) {
  return block("Container", {
    style: {
      padding: emptyPad,
      display: sv("flex"),
      flexDirection: sv("column"),
      width: size(100, "%"),
      gap: gap(0.5),
      ...style,
    },
    props: { children },
  });
}

export function grid(
  children: unknown[],
  columns: string,
  style: Record<string, unknown> = {},
) {
  return block("GridContainer", {
    style: {
      padding: emptyPad,
      display: sv("grid"),
      gridTemplateColumns: [
        { value: "1fr" },
        { value: columns, breakpoint: ["sm"] },
      ],
      gap: gap(1),
      width: size(100, "%"),
      ...style,
    },
    props: { children },
  });
}

export function button(
  label: string,
  url: string,
  variant: "primary" | "outline" | "brand" = "primary",
  textColor?: string,
  style: Record<string, unknown> = {},
  suffixIcon?: string,
) {
  const isExternal = /^https?:\/\//.test(url) || url.startsWith("mailto:");
  const iconColor =
    textColor ??
    (variant === "primary"
      ? C.primaryFg
      : variant === "brand"
        ? C.brand
        : C.foreground);
  const labelChildren = [
    inlineText(label),
    ...(suffixIcon
      ? [
          icon(suffixIcon, {
            width: size(0.9),
            height: size(0.9),
            color: sv(iconColor),
          }),
        ]
      : []),
  ];

  return block("Button", {
    props: {
      type: "link",
      url,
      target: isExternal ? "_blank" : "_self",
      children: [
        inlineContainer(labelChildren, {
          gap: gap(0.4),
          justifyContent: sv("center"),
        }),
      ],
    },
    style: {
      color: sv(
        textColor ??
          (variant === "primary"
            ? C.primaryFg
            : variant === "brand"
              ? C.brand
              : C.foreground),
      ),
      backgroundColor: sv(
        variant === "primary"
          ? C.primary
          : variant === "brand"
            ? C.brandFg
            : "transparent",
      ),
      padding: pad(0.85, 1.35, 0.85, 1.35),
      borderRadius: radius(12),
      borderStyle:
        variant === "outline" || variant === "brand" ? sv("solid") : undefined,
      borderWidth:
        variant === "outline" || variant === "brand"
          ? size(1, "px")
          : undefined,
      borderColor:
        variant === "outline"
          ? sv(C.border)
          : variant === "brand"
            ? sv(C.brand)
            : undefined,
      fontWeight: sv("500"),
      fontSize: size(0.9375),
      textAlign: sv("center"),
      minHeight: size(3, "rem"),
      ...style,
    },
  });
}

/** Action button (e.g. close-current-banner). */
export function actionButton(
  label: string,
  action: string,
  variant: "primary" | "outline" | "brand" = "primary",
  actionData?: Record<string, unknown>,
  style: Record<string, unknown> = {},
) {
  return block("Button", {
    props: {
      type: "action",
      action,
      actionData,
      children: [inlineContainer([inlineText(label)])],
    },
    style: {
      color: sv(variant === "primary" ? C.primaryFg : C.foreground),
      backgroundColor: sv(
        variant === "primary"
          ? C.primary
          : variant === "brand"
            ? C.background
            : "transparent",
      ),
      padding: pad(0.5, 1, 0.5, 1),
      borderRadius: radius(999),
      borderStyle:
        variant === "outline" || variant === "brand" ? sv("solid") : undefined,
      borderWidth:
        variant === "outline" || variant === "brand"
          ? size(1, "px")
          : undefined,
      borderColor:
        variant === "outline" || variant === "brand" ? sv(C.border) : undefined,
      fontWeight: sv("500"),
      fontSize: size(0.875),
      textAlign: sv("center"),
      flexShrink: sv("0"),
      minHeight: size(2.75, "rem"),
      ...style,
    },
  });
}

/**
 * One-time bottom StickyBanner for cookie acknowledgment.
 * Put in the footer so every page inherits it.
 */
export function cookieAcknowledgmentBanner(
  opts: {
    message?: string;
    buttonLabel?: string;
  } = {},
) {
  const message =
    opts.message ??
    "We use cookies to run the site and understand how it's used.";
  const buttonLabel = opts.buttonLabel ?? "Got it";

  const modalId = "cookie-acknowledgment-banner";

  return block(
    "StickyBanner",
    {
      style: {
        width: size(100, "%"),
        backgroundColor: sv(C.background),
        boxShadow: [
          {
            value: {
              x: 0,
              y: 8,
              blur: 0,
              spread: 0,
              color: C.foreground,
              inset: false,
            },
          },
        ],
        padding: pad(0, 0, 0, 0),
        customCss: sv("padding-bottom: env(safe-area-inset-bottom, 0px);"),
      },
      props: {
        show: "one-time",
        position: "bottom",
        showCloseButton: true,
        content: {
          children: [
            container(
              [
                inlineContainer(
                  [
                    inlineText(message, {
                      fontSize: size(0.8125),
                      fontWeight: sv("500"),
                      color: sv(C.foreground),
                    }),
                    link("Privacy policy", "/privacy", {
                      fontSize: size(0.8125),
                      fontWeight: sv("600"),
                      color: sv(C.foreground),
                      textDecoration: sv("underline"),
                    }),
                  ],
                  {
                    gap: gap(0.35),
                    flexWrap: sv("wrap"),
                    alignItems: sv("baseline"),
                    flexGrow: sv(1),
                  },
                ),
                actionButton(
                  buttonLabel,
                  "close-modal",
                  "primary",
                  { modalId },
                  {
                    minHeight: size(2.75, "rem"),
                    fontSize: size(0.8125),
                    padding: pad(0.45, 0.9, 0.45, 0.9),
                  },
                ),
              ],
              {
                display: sv("flex"),
                flexDirection: [
                  { value: "row" },
                  { value: "row", breakpoint: ["sm"] },
                ],
                flexWrap: sv("wrap"),
                alignItems: sv("center"),
                justifyContent: sv("space-between"),
                gap: gap(0.65),
                width: size(100, "%"),
                padding: [
                  ...pad(0.65, 2.5, 0.65, 1),
                  {
                    value: {
                      top: { value: 0.75, unit: "rem" },
                      right: { value: 1.5, unit: "rem" },
                      bottom: { value: 0.75, unit: "rem" },
                      left: { value: 1.5, unit: "rem" },
                    },
                    breakpoint: ["sm"],
                  },
                ],
              },
            ),
          ],
        },
      },
    },
    undefined,
    modalId,
  );
}

/** Standalone editorial text links: always-on underline, stronger on hover. */
export function textLinkStyle(style: Record<string, unknown> = {}) {
  return {
    color: sv(C.foreground),
    fontWeight: sv("500"),
    textDecoration: sv("underline"),
    transition: sv("text-decoration-color 180ms ease"),
    customCss: [
      {
        value:
          "text-decoration-thickness: 1px; text-underline-offset: 4px; text-decoration-color: hsl(var(--value-foreground-color) / 0.4);",
      },
      {
        value: "text-decoration-color: hsl(var(--value-foreground-color));",
        state: selfHoverFocus,
      },
    ],
    ...style,
  };
}

/** Nav/footer: no permanent underline; underline on hover. */
export function plainLinkStyle(style: Record<string, unknown> = {}) {
  return {
    textDecoration: [
      { value: "none" },
      { value: "underline", state: selfHover },
    ],
    customCss: sv(
      "text-decoration-thickness: 1px; text-underline-offset: 4px;",
    ),
    transition: sv("text-decoration 180ms ease, color 180ms ease"),
    ...style,
  };
}

export function hoverLinkStyle(style: Record<string, unknown> = {}) {
  return {
    color: sv(C.foreground),
    fontWeight: sv("500"),
    textDecoration: [
      { value: "none" },
      { value: "underline", state: selfHover },
      {
        value: "underline",
        state: [{ state: "focus" as const, target: { type: "self" as const } }],
      },
    ],
    customCss: sv(
      "text-decoration-thickness: 1px; text-underline-offset: 4px;",
    ),
    transition: sv("text-decoration 180ms ease"),
    ...style,
  };
}

export function textLink(
  label: string,
  url: string,
  style: Record<string, unknown> = {},
) {
  return link(label, url, textLinkStyle(style));
}

export function hoverLink(
  label: string,
  url: string,
  style: Record<string, unknown> = {},
) {
  return link(label, url, hoverLinkStyle(style));
}

export function link(
  label: string,
  url: string,
  style: Record<string, unknown> = {},
) {
  const isExternal = /^https?:\/\//.test(url) || url.startsWith("mailto:");
  const trimmed = label.trim();
  const externalArrow = /↗$/.test(trimmed);
  const forwardArrow = /→$/.test(trimmed);
  const text = label.replace(/\s*[→↗]\s*$/, "");
  const iconColor = style.color ?? sv(C.foreground);
  const suffix = externalArrow
    ? arrowIcon({ color: iconColor })
    : forwardArrow
      ? arrowRightIcon({ color: iconColor })
      : null;

  return block("Link", {
    props: {
      url,
      target: isExternal ? "_blank" : "_self",
      children: suffix
        ? [
            inlineContainer([inlineText(text), suffix], {
              gap: gap(0.25),
              alignItems: sv("center"),
            }),
          ]
        : [inlineText(text)],
    },
    style: {
      color: sv(C.mutedFg),
      fontSize: size(0.875),
      ...style,
    },
  });
}

export function image(
  src: string,
  alt = "",
  style: Record<string, unknown> = {},
  linkHref?: string | null,
) {
  return block("Image", {
    props: { src: assetUrl(src), alt, linkHref: linkHref ?? null },
    style: {
      objectFit: sv("cover"),
      objectPosition: [{ value: { x: 50, y: 50 } }],
      width: size(100, "%"),
      maxWidth: size(100, "%"),
      display: sv("block"),
      borderRadius: radius(16),
      ...style,
    },
  });
}

/** Self-hosted mp4 (seed uploads like images). Autoplay loops are muted. */
