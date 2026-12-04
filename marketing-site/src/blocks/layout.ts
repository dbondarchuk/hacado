/** Section chrome and page wrappers. */
import { bid, block, C, gap, pad, rise, size, sv, withClass } from "./core";
import {
  container,
  heading,
  icon,
  inlineText,
  text,
} from "./primitives";

export function slot(children: unknown[], style: Record<string, unknown> = {}) {
  return { id: bid(), style, children };
}

export function section(
  children: unknown[],
  style: Record<string, unknown> = {},
) {
  return container(children, {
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
  });
}

export function badge(label: string) {
  return inlineText(label, {
    fontSize: size(0.875),
    fontWeight: sv("500"),
    color: sv(C.mutedFg),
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
  return withClass(
    container(children, {
      alignItems: sv("flex-start"),
      gap: gap(0.75),
      padding: pad(0, 0, 1.5, 0),
      maxWidth: size(40, "rem"),
    }),
    rise(),
  );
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

/** Scroll-in motion for `.m-rise` blocks. Time-based if view timelines are unsupported. */
function motionStyles() {
  return customHtml(
    `<style>
@keyframes m-rise{from{opacity:0;translate:0 16px}to{opacity:1;translate:0 0}}
.m-rise{animation:m-rise .7s cubic-bezier(.22,1,.36,1) both;animation-timeline:view();animation-range:entry 0% cover 30%}
.m-rise-d1{animation-range:entry 5% cover 35%}
.m-rise-d2{animation-range:entry 10% cover 40%}
.m-rise-d3{animation-range:entry 14% cover 44%}
.m-rise-d4{animation-range:entry 18% cover 48%}
.m-rise-d5{animation-range:entry 22% cover 52%}
.m-rise-d6{animation-range:entry 26% cover 56%}
@media (prefers-reduced-motion:reduce){
  .m-rise{animation:none;opacity:1;translate:none}
}
</style>`,
    {
      height: size(0),
      overflow: sv("hidden"),
      padding: pad(0, 0, 0, 0),
    },
  );
}

export function pageContent(children: unknown[]) {
  return {
    data: {
      fontFamily: "PRIMARY",
      fullWidth: true,
      children: [motionStyles(), ...children],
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
  return {
    title: opts.title,
    slug: opts.slug,
    description: opts.description.slice(0, 1024),
    keywords: opts.keywords.slice(0, 1024),
    published: true,
    fullWidth: true,
    ...(opts.headerName ? { headerName: opts.headerName } : {}),
    ...(opts.doNotCombine ? { doNotCombine: opts.doNotCombine } : {}),
    content: pageContent(opts.children),
  };
}
