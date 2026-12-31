/** Tailwind `md` — drawer below this, overflow/More from here up. */
export const HEADER_DESKTOP_MIN_WIDTH = 768;

export function shouldCollapseHeaderMenu(
  availableWidth: number,
  logoWidth: number,
  itemWidths: number[],
  contentGap: number,
  menuGap: number,
) {
  const menuWidth =
    itemWidths.reduce((sum, width) => sum + width, 0) +
    Math.max(0, itemWidths.length - 1) * menuGap;

  return logoWidth + contentGap + menuWidth > availableWidth + 0.5;
}

export function measureHeaderMenu(
  content: HTMLElement,
  menu: HTMLElement,
  calculate: typeof shouldCollapseHeaderMenu,
) {
  const effectiveWindow = content.ownerDocument.defaultView;
  const logo = content.querySelector<HTMLElement>(".header-logo-container");
  if (!effectiveWindow || !logo) return false;

  const contentStyle = effectiveWindow.getComputedStyle(content);
  const menuStyle = effectiveWindow.getComputedStyle(menu);
  const number = Number.parseFloat;
  const availableWidth =
    content.clientWidth -
    (number(contentStyle.paddingLeft) || 0) -
    (number(contentStyle.paddingRight) || 0);

  const itemWidths = Array.from(menu.children)
    .filter(
      (item) =>
        effectiveWindow.getComputedStyle(item).display !== "none" &&
        !item.hasAttribute("data-header-menu-spacer"),
    )
    .map((item) => {
      const element = item as HTMLElement;
      const itemStyle = effectiveWindow.getComputedStyle(element);
      return (
        element.getBoundingClientRect().width +
        (number(itemStyle.marginLeft) || 0) +
        (number(itemStyle.marginRight) || 0)
      );
    });

  return calculate(
    availableWidth,
    logo.getBoundingClientRect().width,
    itemWidths,
    number(contentStyle.columnGap) || 0,
    number(menuStyle.columnGap) || 0,
  );
}

export function measureHeaderMoreMenu(
  content: HTMLElement,
  menu: HTMLElement,
  action: HTMLElement,
  measure: typeof measureHeaderMenu,
  calculate: typeof shouldCollapseHeaderMenu,
) {
  if (!measure(content, menu, calculate)) {
    return { collapsed: false, hidden: [] as number[] };
  }

  const effectiveWindow = content.ownerDocument.defaultView;
  const logo = content.querySelector<HTMLElement>(".header-logo-container");
  if (!effectiveWindow || !logo) {
    return { collapsed: false, hidden: [] as number[] };
  }

  const contentStyle = effectiveWindow.getComputedStyle(content);
  const menuStyle = effectiveWindow.getComputedStyle(menu);
  const number = Number.parseFloat;
  const available =
    content.clientWidth -
    (number(contentStyle.paddingLeft) || 0) -
    (number(contentStyle.paddingRight) || 0) -
    logo.getBoundingClientRect().width -
    action.getBoundingClientRect().width -
    2 * (number(contentStyle.columnGap) || 0);

  const menuGap = number(menuStyle.columnGap) || 0;
  const hidden: number[] = [];
  let used = 0;
  let visible = 0;
  Array.from(menu.children).forEach((item, index) => {
    if (
      item.hasAttribute("data-header-menu-pinned") ||
      item.hasAttribute("data-header-menu-spacer")
    ) {
      hidden.push(index);
      return;
    }

    const element = item as HTMLElement;
    const itemStyle = effectiveWindow.getComputedStyle(element);
    const width =
      element.getBoundingClientRect().width +
      (number(itemStyle.marginLeft) || 0) +
      (number(itemStyle.marginRight) || 0);

    const next = used + (visible ? menuGap : 0) + width;
    if (next <= available + 0.5) {
      used = next;
      visible++;
    } else {
      hidden.push(index);
    }
  });

  return { collapsed: true, hidden };
}

export function initialHeaderOverflowStyle(options: {
  overflowId: string;
  more: boolean;
  wrapInDesktopMedia: boolean;
}) {
  const root = `[data-header-overflow-id="${options.overflowId}"][data-header-overflow="true"]`;
  const overflowRules = options.more
    ? `${root} [data-header-initial-hidden] { display: none !important; }`
    : `${root} > .header-menu {
      display: flex !important;
      position: fixed !important;
      left: -10000px !important;
      top: 0 !important;
      width: max-content !important;
      visibility: hidden !important;
      pointer-events: none !important;
    }`;

  const inner = `
    ${overflowRules}
    ${root} > .header-mobile-menu { display: flex !important; }
  `;

  if (!options.wrapInDesktopMedia) {
    return inner;
  }

  return `@media (min-width: ${HEADER_DESKTOP_MIN_WIDTH}px) { ${inner} }`;
}

/** Kept stable across server and client builds so hydration sees the same script. */
export function initialHeaderOverflowScript(
  forceDesktop: boolean,
  more: boolean,
) {
  return `(() => {
    const script = document.currentScript;
    const content = script.previousElementSibling.previousElementSibling;
    const visible = content.querySelector(".header-menu-nav");
    const moreMode = ${more};
    const menu = moreMode
      ? content.querySelector("[data-header-measure-menu]")
      : visible;
    const action = moreMode
      ? content.querySelector("[data-header-measure-action]")
      : null;
    const logo = content.querySelector(".header-logo-container");

    if (!menu || !logo || !visible || (moreMode && !action)) {
      return;
    }

    const number = Number.parseFloat;

    function itemWidth(item) {
      const style = getComputedStyle(item);
      return (
        item.getBoundingClientRect().width +
        (number(style.marginLeft) || 0) +
        (number(style.marginRight) || 0)
      );
    }

    function update() {
      const desktop =
        ${forceDesktop} ||
        window.matchMedia("(min-width: ${HEADER_DESKTOP_MIN_WIDTH}px)").matches;
      const contentStyle = getComputedStyle(content);
      const menuStyle = getComputedStyle(menu);
      const available =
        content.clientWidth -
        (number(contentStyle.paddingLeft) || 0) -
        (number(contentStyle.paddingRight) || 0);
      const gap = number(contentStyle.columnGap) || 0;
      const menuGap = number(menuStyle.columnGap) || 0;
      const items = Array.from(menu.children).filter(
        (item) =>
          getComputedStyle(item).display !== "none" &&
          !item.hasAttribute("data-header-menu-spacer"),
      );
      const total =
        items.reduce((sum, item) => sum + itemWidth(item), 0) +
        Math.max(0, items.length - 1) * menuGap;
      const collapsed =
        desktop &&
        logo.getBoundingClientRect().width + gap + total > available + 0.5;
      const hidden = [];

      if (collapsed && moreMode) {
        const limit =
          available -
          logo.getBoundingClientRect().width -
          action.getBoundingClientRect().width -
          2 * gap;
        let used = 0;
        let count = 0;

        Array.from(menu.children).forEach((item, index) => {
          if (
            item.hasAttribute("data-header-menu-pinned") ||
            item.hasAttribute("data-header-menu-spacer")
          ) {
            hidden.push(index);
            return;
          }

          const next = used + (count ? menuGap : 0) + itemWidth(item);

          if (next <= limit + 0.5) {
            used = next;
            count++;
          } else {
            hidden.push(index);
          }
        });
      }

      content.dataset.headerOverflow = String(collapsed);

      for (let i = 0; i < visible.children.length; i++) {
        visible.children[i].toggleAttribute(
          "data-header-initial-hidden",
          collapsed && hidden.includes(i),
        );
      }
    }

    const observer = new ResizeObserver(update);
    observer.observe(content);
    observer.observe(logo);
    observer.observe(menu);

    if (action) {
      observer.observe(action);
    }

    for (const item of menu.children) {
      observer.observe(item);
    }

    window.addEventListener("resize", update);
    content.addEventListener("load", update, true);
    document.fonts?.addEventListener("loadingdone", update);
    script.cleanupHeaderOverflow = () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      content.removeEventListener("load", update, true);
      document.fonts?.removeEventListener("loadingdone", update);
    };
    update();
  })();`;
}
