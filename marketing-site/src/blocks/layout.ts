/** Section chrome and page wrappers. */
import { bid, block, C, gap, pad, radius, size, sv, withEntrance } from "./core";
import {
  container,
  heading,
  icon,
  inlineText,
  link,
  text,
} from "./primitives";

export function slot(children: unknown[], style: Record<string, unknown> = {}) {
  return { id: bid(), style, children };
}

export function section(
  children: unknown[],
  style: Record<string, unknown> = {},
) {
  return withEntrance(container(children, {
    padding: pad(2, 1.5, 2, 1.5),
    maxWidth: size(72, "rem"),
    margin: sv({
      top: { value: 0, unit: "rem" },
      bottom: { value: 0, unit: "rem" },
      left: "auto",
      right: "auto",
    }),
    gap: gap(0.5),
    ...style,
  }));
}

export function badge(label: string) {
  return block("InlineContainer", {
    style: {
      padding: pad(0.28, 0.7, 0.28, 0.7),
      display: sv("inline-flex"),
      alignItems: sv("center"),
      backgroundColor: sv(C.accent),
      borderRadius: radius(999),
      width: [{ value: "max-content" }],
    },
    props: {
      children: [
        inlineText(label, {
          fontSize: size(0.75),
          fontWeight: sv("500"),
          color: sv(C.accentFg),
        }),
      ],
    },
  });
}

export function sectionIntro(opts: {
  eyebrow?: string;
  title: string;
  body?: string;
}) {
  const children: unknown[] = [];
  if (opts.eyebrow) {
    children.push(
      inlineText(opts.eyebrow, {
        fontSize: size(0.875),
        fontWeight: sv("500"),
        color: sv(C.mutedFg),
      }),
    );
  }
  children.push(
    heading("h2", opts.title, {
      fontSize: [
        { value: { value: 2, unit: "rem" } },
        { value: { value: 2.75, unit: "rem" }, breakpoint: ["md"] },
      ],
      fontWeight: sv("500"),
      letterSpacing: sv({ value: -0.035, unit: "rem" }),
      lineHeight: sv({ value: 1.08, unit: "" }),
    }),
  );
  if (opts.body) {
    children.push(text(opts.body, { color: sv(C.mutedFg) }));
  }
  return container(children, {
    alignItems: sv("flex-start"),
    gap: gap(0.75),
    padding: pad(0, 0, 1.5, 0),
    maxWidth: size(40, "rem"),
  });
}

export function banner(message: string) {
  return container(
    [
      icon("megaphone", {
        width: size(1.25),
        height: size(1.25),
        fill: sv("currentColor"),
      }),
      inlineText(message, { fontSize: size(0.875), fontWeight: sv("500") }),
    ],
    {
      display: sv("flex"),
      flexDirection: sv("row"),
      alignItems: sv("center"),
      justifyContent: sv("center"),
      gap: gap(0.75),
      padding: pad(0.75, 1.25, 0.75, 1.25),
      backgroundColor: sv(C.primary),
      color: sv(C.primaryFg),
      width: size(100, "%"),
    },
  );
}

/** Page-level content rendered above a compatible header. */
export function aboveHeaderAnnouncement(message: string, href: string) {
  return block(
    "AboveHeader",
    {
      style: {
        backgroundColor: sv(C.primary),
        width: size(100, "%"),
      },
      props: {
        position: "static",
        content: {
          children: [
            container(
              [
                icon("megaphone", {
                  color: sv(C.primaryFg),
                  width: size(1),
                  height: size(1),
                }),
                inlineText(message, {
                  color: sv(C.primaryFg),
                  fontSize: size(0.875),
                  fontWeight: sv("500"),
                }),
                link("Explore the integration →", href, {
                  color: sv(C.primaryFg),
                  fontSize: size(0.875),
                  fontWeight: sv("600"),
                  textDecoration: sv("underline"),
                }),
              ],
              {
                flexDirection: sv("row"),
                flexWrap: sv("wrap"),
                alignItems: sv("center"),
                justifyContent: sv("center"),
                gap: gap(0.6),
                padding: pad(0.65, 1, 0.65, 1),
              },
            ),
          ],
        },
      },
    },
    { placement: "above-header" },
  );
}

export function redirect(url: string, permanent = true) {
  return block("Redirect", {
    props: { url, permanent },
  });
}

export function customHtml(
  html: string,
  style: Record<string, unknown> = {},
) {
  return block("CustomHTML", {
    props: { html },
    style: { width: size(100, "%"), ...style },
  });
}

/** Forms app block - requires the Forms connected app on the org. */
export function formsForm(opts: {
  formId: string;
  formsAppId: string;
  style?: Record<string, unknown>;
}) {
  return block(
    "Form",
    {
      props: { formId: opts.formId },
      style: {
        padding: pad(1, 1.5, 1, 1.5),
        display: sv("flex"),
        flexDirection: sv("column"),
        width: size(100, "%"),
        gap: gap(0.5),
        ...opts.style,
      },
    },
    { formsAppId: opts.formsAppId },
  );
}

export function pageContent(children: unknown[]) {
  return {
    data: {
      fontFamily: "PRIMARY",
      fullWidth: true,
      children,
    },
    id: bid(),
    type: "PageLayout",
  };
}

export function pageDoc(opts: {
  title: string;
  slug: string;
  description: string;
  keywords: string;
  children: unknown[];
  /** Page-header name to attach at seed time (default: Main Header). */
  headerName?: string;
  doNotCombine?: {
    title?: boolean;
    description?: boolean;
    keywords?: boolean;
  };
}) {
  if (!opts.description.trim()) {
    throw new Error(`Marketing page "${opts.slug}" requires a description.`);
  }

  return {
    title: opts.title,
    slug: opts.slug,
    description: opts.description.slice(0, 1024),
    keywords: opts.keywords.slice(0, 1024),
    published: true,
    fullWidth: true,
    ...(opts.headerName ? { headerName: opts.headerName } : {}),
    doNotCombine: { ...opts.doNotCombine, description: true },
    content: pageContent(opts.children),
  };
}
