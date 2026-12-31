/**
 * First-paint header scroll.
 *
 * Why this is an inline <style> + <script>, not React:
 * - The header is a client component. `useLayoutEffect` runs after hydrate, so a
 *   restored scroll position would flash the rest (unscrolled) chrome first.
 * - CSS cannot see scrollY or the marker, so rest vs scrolled offset has to be
 *   decided in JS. We still keep the *values* on CSS variables.
 * - The script must not write to <header>: React hydrates that node and would
 *   clobber inline styles. It only sets data-* on itself and CSS variables on
 *   an extra rule in the sibling <style> (React compares the style text, not
 *   extra insertRule rules).
 * - The script text is a literal (not `fn.toString()`). Server and client
 *   bundles minify differently; a generated string would mismatch on hydrate.
 *
 * DOM the script expects, in order: [optional above slot], marker, style, script, header.
 */

const DESKTOP_MIN_WIDTH = 1024;
const WIDE_MIN_WIDTH = 1280;

export type InitialHeaderScrollConfig = {
  allowContentAbove: boolean;
  positionIsSticky: boolean;
  restOffsetMobile: number;
  restOffsetDesktop: number;
  scrolledOffsetMobile: number;
  scrolledOffsetDesktop: number;
  /** Matches this header once the script sets data-header-initial-scrolled=true. */
  scrolledSelector: string;
  /** Matches this header once the script sets data-header-initial-positioned=true. */
  positionedSelector: string;
};

function cssTop(offsetVar: string) {
  return `top: calc(var(${offsetVar}) + var(--header-initial-above, 0px)) !important;`;
}

function cssAppliedTop(fallbackVar: string) {
  return `top: calc(var(--header-initial-applied-offset, var(${fallbackVar})) + var(--header-initial-above, 0px)) !important;`;
}

export function initialHeaderScrollStyle(options: {
  scrolledSelector: string;
  positionedSelector: string;
  useCustomWidth: boolean;
  positionIsFixed: boolean;
  needsInitialFixedAbove: boolean;
}) {
  const {
    scrolledSelector,
    positionedSelector,
    useCustomWidth,
    positionIsFixed,
    needsInitialFixedAbove,
  } = options;

  // Until the script sets --header-initial-applied-offset, fall back to rest
  // offset so a scrolled page does not paint with the scrolled offset first.
  const widthRadius = (widthVar: string, radiusVar: string) =>
    useCustomWidth
      ? `width: var(${widthVar}) !important; border-radius: var(${radiusVar}) !important;`
      : "";

  const fixedAboveMobile = needsInitialFixedAbove
    ? `${positionedSelector} { position: fixed !important; ${cssTop("--header-initial-rest-offset-mobile")} }`
    : "";

  const fixedAboveDesktop = needsInitialFixedAbove
    ? `${positionedSelector} { ${cssTop("--header-initial-rest-offset-desktop")} }`
    : "";

  const wideWidth = useCustomWidth
    ? `@media (min-width: ${WIDE_MIN_WIDTH}px) { ${scrolledSelector} { width: var(--header-initial-width-wide) !important; } }`
    : "";

  return `
    ${fixedAboveMobile}
    ${scrolledSelector} {
      ${widthRadius("--header-initial-width-mobile", "--header-initial-radius-mobile")}
      ${cssAppliedTop("--header-initial-rest-offset-mobile")}
      filter: var(--header-initial-shadow-mobile) !important;
      ${positionIsFixed ? "position: fixed !important;" : ""}
    }
    @media (min-width: ${DESKTOP_MIN_WIDTH}px) {
      ${fixedAboveDesktop}
      ${scrolledSelector} {
        ${widthRadius("--header-initial-width-desktop", "--header-initial-radius-desktop")}
        ${cssAppliedTop("--header-initial-rest-offset-desktop")}
        filter: var(--header-initial-shadow-desktop) !important;
      }
    }
    ${wideWidth}
  `;
}

export function initialHeaderScrollScript(config: InitialHeaderScrollConfig) {
  // Only header-specific numbers and selectors are interpolated. The runtime
  // below is otherwise a fixed program so it stays readable and hydration-stable.
  return `(() => {
    const config = ${JSON.stringify(config)};
    const script = document.currentScript;
    const styleElement = script.previousElementSibling;
    const marker = styleElement.previousElementSibling;
    const slot = config.allowContentAbove ? marker.previousElementSibling : null;
    const sheet = styleElement.sheet;
    // Empty rule whose custom properties apply only to this header (unique selectors).
    const rule = sheet.cssRules[sheet.insertRule(
      config.scrolledSelector + "," + config.positionedSelector + " {}",
      sheet.cssRules.length
    )];

    function update() {
      if (!script.isConnected) {
        window.removeEventListener("scroll", update);
        return;
      }

      const desktop = window.matchMedia("(min-width: ${DESKTOP_MIN_WIDTH}px)").matches;
      const rest = desktop ? config.restOffsetDesktop : config.restOffsetMobile;
      const scrolledOffset = desktop
        ? config.scrolledOffsetDesktop
        : config.scrolledOffsetMobile;
      const above = slot ? Math.max(0, slot.getBoundingClientRect().bottom) : 0;
      const scrolled = config.positionIsSticky
        ? marker.getBoundingClientRect().top < above + rest
        : window.scrollY > 10;

      rule.style.setProperty("--header-initial-above", above + "px");
      rule.style.setProperty(
        "--header-initial-applied-offset",
        (scrolled ? scrolledOffset : rest) + "px"
      );
      script.dataset.headerInitialPositioned = "true";
      script.dataset.headerInitialScrolled = String(scrolled);
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
  })();`;
}

export function initialHeaderMenuButtonScript() {
  return `(() => {
    const script = document.currentScript;
    const header = script.closest("header");
    // First-paint scroll script is the previous sibling of <header>.
    const initial = header?.previousElementSibling;

    if (!initial?.hasAttribute("data-header-initial-id")) {
      return;
    }

    const buttons = header.querySelectorAll("[data-menu-button-scrolled-class]");

    for (const button of buttons) {
      button.headerRestClass = button.className;
      button.headerRestColor = button.style.color;
    }

    function update() {
      if (!initial.isConnected) {
        window.removeEventListener("scroll", update);
        return;
      }

      const scrolled = initial.dataset.headerInitialScrolled === "true";

      for (const button of buttons) {
        button.className = scrolled
          ? button.dataset.menuButtonScrolledClass
          : button.headerRestClass;
        button.style.color = scrolled
          ? button.dataset.menuButtonScrolledColor
          : button.headerRestColor;
      }
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
  })();`;
}
