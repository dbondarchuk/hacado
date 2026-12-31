/** Headers and footer. */
import {
  bid,
  C,
  container,
  cookieAcknowledgmentBanner,
  DOCS_URL,
  gap,
  grid,
  heading,
  image,
  inlineContainer,
  inlineText,
  link,
  plainLinkStyle,
  radius,
  size,
  sv,
  text,
} from "../blocks";
import {
  nav,
  SIGNIN_URL,
  SIGNUP_URL,
  site,
  TEMPLATE_PREVIEWS_URL,
} from "../content/site";
import { HERO_HEADER_NAME, MAIN_FOOTER_NAME, MAIN_HEADER_NAME } from "./shared";

const NAV_TEXT = "text-[14px]";
const NAV_LINK_CLASS = `rounded-md px-3 py-2 ${NAV_TEXT} font-medium text-foreground/80 hover:text-foreground`;
/** Light nav over image heroes; scrolled.className reverses back to foreground. */
const HERO_NAV_LINK_CLASS = `rounded-md px-3 py-2 ${NAV_TEXT} font-medium text-primary-foreground hover:text-primary-foreground/80`;
const HERO_NAV_LINK_SCROLLED_CLASS = `${NAV_TEXT} text-foreground/80 hover:text-foreground`;

function brandLogoText() {
  return [
    {
      type: "paragraph" as const,
      content: [
        {
          text: "hacado",
          marks: { fontFamily: "var(--font-tertiary-value)" },
        },
      ],
    },
  ];
}

function buildMenu(opts?: { overlay?: boolean }) {
  const overlay = Boolean(opts?.overlay);
  const linkClass = overlay ? HERO_NAV_LINK_CLASS : NAV_LINK_CLASS;
  const linkScrolled = overlay
    ? { className: HERO_NAV_LINK_SCROLLED_CLASS }
    : undefined;

  return [
    {
      type: "spacer" as const,
    },
    ...nav.map((item) => {
      if (item.children?.length) {
        const overview =
          item.href === "/compare"
            ? []
            : [
                {
                  type: "link" as const,
                  label: `All ${item.label.toLowerCase()}`,
                  url: item.href,
                  variant: "none" as const,
                  size: "none" as const,
                  className: HERO_NAV_LINK_SCROLLED_CLASS,
                },
              ];
        return {
          type: "submenu" as const,
          label: item.label,
          twoColumns: item.children.length > 6,
          hideChevron: true,
          className: linkClass,
          ...(linkScrolled ? { scrolled: linkScrolled } : {}),
          children: [
            ...overview,
            ...item.children.map((child) => ({
              type: "link" as const,
              label: child.label,
              url: child.href,
              variant: "none" as const,
              size: "none" as const,
              className: HERO_NAV_LINK_SCROLLED_CLASS,
            })),
          ],
        };
      }
      return {
        type: "link" as const,
        label: item.label,
        url: item.href,
        variant: "none" as const,
        size: "none" as const,
        className: linkClass,
        ...(linkScrolled ? { scrolled: linkScrolled } : {}),
      };
    }),
    {
      type: "spacer" as const,
    },
    {
      type: "link" as const,
      label: "Log in",
      url: SIGNIN_URL,
      variant: "none" as const,
      size: "none" as const,
      className: linkClass,
      ...(linkScrolled ? { scrolled: linkScrolled } : {}),
    },
    {
      type: "button" as const,
      label: "Get started free",
      url: SIGNUP_URL,
      variant: "primary" as const,
      size: "default" as const,
      className:
        "!rounded-[10px] rounded-[10px] px-3.5 py-2 text-sm font-medium",
      showOnMobileHeader: true,
    },
  ];
}

/** Collapse desktop nav into More instead of covering the logo and CTA. */
const overflowMenu = {
  collapseMenuOnOverflow: true,
  collapsedMenuBehavior: "more" as const,
};

/** Inset pill chrome: offset, radius, blur, and a lighter shadow. */
const floatingChrome = {
  useCustomWidth: true,
  width: {
    base: { value: 94, unit: "%" as const },
  },
  borderRadius: "full" as const,
  fullWidthContent: true,
  topOffset: 16,
  backdropBlur: true,
  shadow: true,
  ...overflowMenu,
};

/** Sticky pill for home and other pages without a photo overlay hero. */
export function buildHeader() {
  return {
    name: MAIN_HEADER_NAME,
    showLogo: true,
    position: "sticky" as const,
    allowContentAbove: true,
    ...floatingChrome,
    backgroundColor: "var(--value-background-color)",
    textColor: "var(--value-foreground-color)",
    logoSize: "xsmall",
    logoNameFontSize: "small",
    customLogoText: brandLogoText(),
    scrolled: {
      shadow: true,
      backdropBlur: true,
      topOffset: 16,
    },
    menu: buildMenu(),
  };
}

/**
 * Fixed transparent header for pages whose first viewport is a PageHero
 * with an image background. Gains a solid background + reversed nav colors
 * after scroll, as a floating pill.
 */
export function buildHeroHeader() {
  return {
    name: HERO_HEADER_NAME,
    showLogo: true,
    position: "fixed" as const,
    ...floatingChrome,
    backgroundColor: "transparent",
    textColor: "var(--value-primary-foreground-color)",
    logoSize: "xsmall",
    logoNameFontSize: "small",
    logo: "/assets/logo-white.svg",
    customLogoText: brandLogoText(),
    scrolled: {
      backgroundColor: "var(--value-background-color)",
      textColor: "var(--value-foreground-color)",
      backdropBlur: true,
      shadow: true,
      logo: "/assets/logo.svg",
      topOffset: 16,
    },
    menu: buildMenu({ overlay: true }),
  };
}

export function buildHeaders() {
  return [buildHeader(), buildHeroHeader()];
}

const footerColumns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/features" },
      { label: "Templates", href: TEMPLATE_PREVIEWS_URL },
      { label: "Pricing", href: "/pricing" },
      { label: "Avo", href: `${DOCS_URL}/docs/avo` },
      { label: "Payments", href: "/features/payments" },
      { label: "Gift cards", href: "/features/gift-cards" },
    ],
  },
  {
    title: "Who it's for",
    links: [
      { label: "Nail artists", href: "/use-cases/nail-artists" },
      { label: "Hair stylists", href: "/use-cases/hair-stylists" },
      { label: "Lash & brow", href: "/use-cases/lash-and-brow" },
      { label: "Tattoo artists", href: "/use-cases/tattoo-artists" },
      { label: "Salons", href: "/use-cases/salons-clinics" },
      { label: "All industries", href: "/use-cases" },
    ],
  },
  {
    title: "Compare",
    links: [
      { label: "Hacado vs Fresha", href: "/compare/fresha" },
      { label: "Hacado vs Booksy", href: "/compare/booksy" },
      { label: "Hacado vs GlossGenius", href: "/compare/glossgenius" },
      { label: "Hacado vs Square", href: "/compare/square-appointments" },
      { label: "Hacado vs Vagaro", href: "/compare/vagaro" },
      { label: "All comparisons", href: "/compare" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Integrations", href: "/integrations" },
      { label: "Blog", href: "/blog" },
      { label: "Documentation", href: DOCS_URL },
      { label: "Support", href: "/support" },
      { label: "Switching platforms", href: "/migrate-from-fresha" },
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Photo credits", href: "/photo-credits" },
    ],
  },
];

const footerLegal = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "SMS policy", href: "/sms-policy" },
];

export function buildFooter() {
  const year = new Date().getFullYear();
  const brandCol = container(
    [
      inlineContainer(
        [
          image("/assets/logo-white.svg", "Hacado", {
            width: size(1.5),
            height: size(1.5),
            minWidth: size(1.5),
            maxWidth: size(1.5),
            borderRadius: radius(0),
            objectFit: sv("contain"),
            display: sv("block"),
            flexShrink: sv("0"),
          }),
          heading("h3", "hacado", {
            fontSize: sv({ value: 1.25, unit: "rem" }),
            fontFamily: sv("var(--font-tertiary-value)"),
            color: sv(C.primaryFg),
          }),
        ],
        { gap: gap(0.5), alignItems: sv("center") },
      ),
      text(
        "Hacado helps independent professionals and studios build their own websites, accept bookings and manage their businesses in one place.",
        {
          color: sv(C.primaryFg),
          fontSize: sv({ value: 0.9375, unit: "rem" }),
        },
      ),
    ],
    { gap: sv({ value: 0.75, unit: "rem" }) },
  );

  const cols = footerColumns.map((col) =>
    container(
      [
        inlineText(col.title, {
          fontSize: size(0.8125),
          fontWeight: sv("600"),
          color: sv(C.primaryFg),
        }),
        ...col.links.map((l) =>
          link(
            l.label,
            l.href,
            plainLinkStyle({
              fontSize: size(0.875),
              color: sv(C.primaryFg),
            }),
          ),
        ),
      ],
      { gap: sv({ value: 0.5, unit: "rem" }) },
    ),
  );
  const inner = container(
    [
      grid([brandCol, ...cols], "repeat(5, minmax(0, 1fr))", {
        gridTemplateColumns: [
          { value: "1fr" },
          { value: "repeat(2, minmax(0, 1fr))", breakpoint: ["sm"] },
          { value: "repeat(5, minmax(0, 1fr))", breakpoint: ["lg"] },
        ],
        gap: sv({ value: 2, unit: "rem" }),
        width: size(100, "%"),
      }),
      container(
        [
          text(`© ${year} ${site.name}. All rights reserved.`, {
            color: sv(C.primaryFg),
            fontSize: sv({ value: 0.875, unit: "rem" }),
          }),
          inlineContainer(
            footerLegal.map((l) =>
              link(
                l.label,
                l.href,
                plainLinkStyle({
                  fontSize: size(0.875),
                  color: sv(C.primaryFg),
                }),
              ),
            ),
            { gap: gap(1.25), flexWrap: sv("wrap") },
          ),
        ],
        {
          display: sv("flex"),
          flexDirection: [
            { value: "column" },
            { value: "row", breakpoint: ["md"] },
          ],
          justifyContent: sv("space-between"),
          alignItems: [
            { value: "flex-start" },
            { value: "center", breakpoint: ["md"] },
          ],
          gap: gap(0.75),
          width: size(100, "%"),
          padding: [
            {
              value: {
                top: { value: 1.5, unit: "rem" },
                bottom: { value: 0, unit: "rem" },
                left: { value: 0, unit: "rem" },
                right: { value: 0, unit: "rem" },
              },
            },
          ],
          borderStyle: sv("solid"),
          borderWidth: [
            {
              value: {
                top: { value: 1, unit: "px" },
                bottom: { value: 0, unit: "px" },
                left: { value: 0, unit: "px" },
                right: { value: 0, unit: "px" },
              },
            },
          ],
          borderColor: sv("var(--value-primary-foreground-color)"),
        },
      ),
    ],
    {
      maxWidth: size(72, "rem"),
      width: size(100, "%"),
      margin: sv({
        top: { value: 0, unit: "rem" },
        bottom: { value: 0, unit: "rem" },
        left: "auto",
        right: "auto",
      }),
      gap: sv({ value: 2, unit: "rem" }),
    },
  );
  const band = container([inner], {
    padding: [
      {
        value: {
          top: { value: 3.5, unit: "rem" },
          bottom: { value: 2, unit: "rem" },
          left: { value: 1.5, unit: "rem" },
          right: { value: 1.5, unit: "rem" },
        },
      },
    ],
    gap: sv({ value: 0, unit: "rem" }),
    backgroundColor: sv(C.primary),
    width: size(100, "%"),
    alignItems: sv("center"),
  });
  return {
    name: MAIN_FOOTER_NAME,
    content: {
      data: {
        fontFamily: "PRIMARY",
        fullWidth: true,
        children: [band, cookieAcknowledgmentBanner()],
      },
      id: bid(),
      type: "PageLayout",
    },
  };
}
