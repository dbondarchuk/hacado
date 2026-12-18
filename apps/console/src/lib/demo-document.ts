import { normalizePlateBodyValue } from "@hacado/rte/plate-value";

type Node = Record<string, any>;

const primary = "var(--value-primary-color)";
const foreground = "var(--value-foreground-color)";
const primaryForeground = "var(--value-primary-foreground-color)";

/** Text blocks set their own default color instead of inheriting their section's. */
export function fixDemoPrimaryTextColors<T>(document: T): T {
  function visit(value: unknown, onPrimary: boolean): unknown {
    if (Array.isArray(value)) {
      return value.map((child) => visit(child, onPrimary));
    }

    if (!value || typeof value !== "object") return value;

    const node = value as Node;
    const isBlock =
      typeof node.type === "string" &&
      node.data &&
      typeof node.data === "object";

    const style = isBlock ? node.data.style : undefined;
    let background = onPrimary;
    if (Array.isArray(style?.backgroundColor) && style.backgroundColor.length) {
      const colors = style.backgroundColor.map(
        (variant: Node) => variant.value,
      );

      // A transparent layer keeps the underlying background. Mixed responsive
      // backgrounds cannot safely be assigned one foreground for every size.
      if (!colors.every((color: unknown) => color === "transparent")) {
        background =
          colors.every((color: unknown) => color === primary) &&
          style.backgroundColor.some(
            (variant: Node) =>
              !variant.breakpoint?.length && !variant.state?.length,
          );
      }
    }

    const result = Object.fromEntries(
      Object.entries(node).map(([key, child]) => [
        key,
        visit(child, background),
      ]),
    ) as Node;

    if (isBlock && node.type === "Text" && background) {
      const colors = Array.isArray(style?.color) ? style.color : [];
      const hasBase = colors.some(
        (variant: Node) =>
          !variant.breakpoint?.length && !variant.state?.length,
      );

      const corrected = colors.map((variant: Node) =>
        variant.value === foreground
          ? { ...variant, value: primaryForeground }
          : variant,
      );

      if (!hasBase) corrected.unshift({ value: primaryForeground });
      result.data = {
        ...result.data,
        style: { ...result.data.style, color: corrected },
      };
    }

    return result;
  }

  return visit(document, false) as T;
}

export function countDemoBookingBlocks(value: unknown): number {
  if (Array.isArray(value)) {
    return value.reduce((sum, child) => sum + countDemoBookingBlocks(child), 0);
  }

  if (!value || typeof value !== "object") return 0;

  const item = value as Node;
  return (
    (item.type === "BookingModern" && item.data && typeof item.id === "string"
      ? 1
      : 0) +
    Object.values(item).reduce<number>(
      (sum, child) => sum + countDemoBookingBlocks(child),
      0,
    )
  );
}

/** Seed a booking block for generation while preserving an existing placement. */
export function ensureDemoBookingBlock<T>(document: T): T {
  if (countDemoBookingBlocks(document) > 0) return document;

  const root = document as Node;
  if (
    !root ||
    root.type !== "PageLayout" ||
    !Array.isArray(root.data?.children)
  ) {
    return document;
  }

  const ids = new Set<string>();
  const collect = (value: unknown) => {
    if (!value || typeof value !== "object") return;

    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }

    const item = value as Node;
    if (typeof item.id === "string") ids.add(item.id);
    Object.values(item).forEach(collect);
  };

  collect(root);
  let id = "demo-booking-form";
  for (let suffix = 1; ids.has(id); suffix++) {
    id = `demo-booking-form-${suffix}`;
  }

  return {
    ...root,
    data: {
      ...root.data,
      children: [
        {
          id,
          type: "BookingModern",
          data: {
            style: {},
            props: {
              hideTitle: false,
              hideSteps: false,
              scrollToTop: false,
              summaryPosition: "bottom",
              flowOrder: "service-first",
            },
          },
        },
        ...root.data.children,
      ],
    },
  } as T;
}

/** Convert list containers produced by AI into the indent-list format used by the reader. */
export function demoTextValue(value: unknown): unknown {
  const nodes = normalizePlateBodyValue(value) as Node[];

  function convertList(list: Node, depth: number): Node[] {
    const style = list.type === "ol" ? "decimal" : "disc";
    return (list.children ?? []).flatMap((item: Node) => {
      if (item.type !== "li") return [];

      const content: Node[] = [];
      const nested: Node[] = [];
      for (const child of item.children ?? []) {
        if (child.type === "ul" || child.type === "ol") nested.push(child);
        else if (child.type === "lic" || child.type === "p") {
          for (const entry of child.children ?? []) {
            if (entry.type === "ul" || entry.type === "ol") nested.push(entry);
            else content.push(entry);
          }
        } else content.push(child);
      }

      return [
        {
          type: "p",
          indent: depth,
          listStyleType: style,
          children: content.length ? content : [{ text: "" }],
        },
        ...nested.flatMap((node) => convertList(node, depth + 1)),
      ];
    });
  }

  return nodes.flatMap((node) =>
    node.type === "ul" || node.type === "ol" ? convertList(node, 1) : [node],
  );
}

function galleryImages(node: unknown): number {
  if (!node || typeof node !== "object" || Array.isArray(node)) return 0;

  const block = node as Node;
  if (
    block.type === "Image" &&
    !block.data?.props?.linkHref &&
    block.data?.props?.src
  ) {
    return 1;
  }

  if (!["Container", "GridContainer", "Carousel"].includes(block.type)) {
    return -1;
  }

  const children = block.data?.props?.children;
  if (!Array.isArray(children) || !children.length) return -1;

  let count = 0;
  for (const child of children) {
    const next = galleryImages(child);
    if (next < 0) return -1;

    count += next;
  }

  return count;
}

/** Add editable lightboxes to generated non-hero images and image-only galleries. */
export function addDemoImageLightboxes<T>(
  document: T,
  page: "home" | "booking",
): T {
  const root = document as Node;
  if (
    !root ||
    root.type !== "PageLayout" ||
    !Array.isArray(root.data?.children)
  ) {
    return document;
  }

  const ids = new Set<string>();
  const collect = (value: unknown) => {
    if (!value || typeof value !== "object") return;

    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }

    const node = value as Node;
    if (typeof node.id === "string") ids.add(node.id);
    Object.values(node).forEach(collect);
  };

  collect(root);

  const containsHeroHeading = (value: unknown): boolean => {
    if (!value || typeof value !== "object") return false;
    if (Array.isArray(value)) return value.some(containsHeroHeading);

    const node = value as Node;
    return (
      (node.type === "Heading" && node.data?.props?.level === "h1") ||
      Object.values(node).some(containsHeroHeading)
    );
  };

  const wrap = (block: Node, path: string) => {
    const baseId = `${typeof block.id === "string" ? block.id : path}-lightbox`;
    let id = baseId;
    for (let suffix = 1; ids.has(id); suffix++) id = `${baseId}-${suffix}`;
    ids.add(id);
    return {
      id,
      type: "Lightbox",
      data: {
        props: {
          overlay: "default",
          showAltAsDescription: true,
          navigation: true,
          loop: true,
          autoPlay: null,
          children: [block],
        },
      },
    };
  };

  const visit = (
    value: unknown,
    inLightbox: boolean,
    hero: boolean,
    path: string,
  ): unknown => {
    if (Array.isArray(value)) {
      return value.map((child, index) =>
        visit(child, inLightbox, hero, `${path}-${index}`),
      );
    }

    if (!value || typeof value !== "object") return value;

    const node = value as Node;
    const gallery =
      !inLightbox &&
      !hero &&
      (node.type === "GridContainer" ||
        node.type === "Carousel" ||
        (node.type === "Container" &&
          node.data?.style?.display?.some(
            (style: Node) => style.value === "grid",
          ))) &&
      galleryImages(node) >= 2;

    const inside = inLightbox || node.type === "Lightbox" || gallery;
    const result = Object.fromEntries(
      Object.entries(node).map(([key, child]) => [
        key,
        visit(child, inside, hero, `${path}-${key}`),
      ]),
    ) as Node;

    if (gallery) return wrap(result, path);
    if (
      !inside &&
      !hero &&
      result.type === "Image" &&
      result.data?.props?.src &&
      !result.data.props.linkHref
    ) {
      return wrap(result, path);
    }

    return result;
  };

  return {
    ...root,
    data: {
      ...root.data,
      children: root.data.children.map((child: unknown, index: number) =>
        visit(
          child,
          false,
          page === "home" && index === 0 && containsHeroHeading(child),
          `section-${index}`,
        ),
      ),
    },
  } as T;
}

/** Remove unsupported blocks, normalize generated lists, and enable gallery lightboxes. */
export function cleanDemoDocument(
  value: unknown,
  base: string,
  inLightbox = false,
  path = "root",
): unknown {
  if (Array.isArray(value)) {
    return value
      .map((item, index) =>
        cleanDemoDocument(item, base, inLightbox, `${path}-${index}`),
      )
      .filter((item) => item !== undefined);
  }

  if (!value || typeof value !== "object") return value;

  const item = value as Node;
  if (
    [
      "BookingSimple",
      "BookingConfirmationSimple",
      "BookingConfirmationModern",
      "ModifyAppointmentFormSimple",
      "ModifyAppointmentFormModern",
      "CatalogValue",
      "CustomHTML",
      "Redirect",
    ].includes(item.type)
  ) {
    return undefined;
  }

  const inside = inLightbox || item.type === "Lightbox";
  const result = Object.fromEntries(
    Object.entries(item).map(([key, child]) => [
      key,
      base &&
      (key === "href" || key === "url") &&
      (child === "/" || child === "/book")
        ? `${base}${child === "/" ? "" : child}`
        : cleanDemoDocument(child, base, inside, `${path}-${key}`),
    ]),
  ) as Node;

  if (result.type === "Text" && result.data?.props?.value != null) {
    result.data.props.value = demoTextValue(result.data.props.value);
  }

  const isGrid =
    result.type === "GridContainer" ||
    (result.type === "Container" &&
      result.data?.style?.display?.some(
        (style: Node) => style.value === "grid",
      ));

  if (
    !inside &&
    (isGrid || result.type === "Carousel") &&
    galleryImages(result) >= 2
  ) {
    return {
      id: `${result.id || path}-lightbox`,
      type: "Lightbox",
      data: {
        props: {
          overlay: "default",
          showAltAsDescription: true,
          navigation: true,
          loop: true,
          autoPlay: null,
          children: [result],
        },
      },
    };
  }

  return result;
}
