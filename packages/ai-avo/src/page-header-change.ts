export const PAGE_HEADER_RESET_FIELDS = [
  "width.base",
  "width.xl",
  "scrolled.width.base",
  "scrolled.width.xl",
  "scrolled.borderRadius",
  "scrolled.topOffset",
  "scrolled.backgroundColor",
  "scrolled.textColor",
  "scrolled.shadow",
  "scrolled.backdropBlur",
  "mobile.width.base",
  "mobile.borderRadius",
  "mobile.topOffset",
  "mobile.backgroundColor",
  "mobile.textColor",
  "mobile.shadow",
  "mobile.backdropBlur",
  "mobile.scrolled.width.base",
  "mobile.scrolled.borderRadius",
  "mobile.scrolled.topOffset",
  "mobile.scrolled.backgroundColor",
  "mobile.scrolled.textColor",
  "mobile.scrolled.shadow",
  "mobile.scrolled.backdropBlur",
  "menuButton.variant",
  "menuButton.size",
  "menuButton.textColor",
  "menuButton.className",
  "menuButton.scrolled.variant",
  "menuButton.scrolled.size",
  "menuButton.scrolled.textColor",
  "menuButton.scrolled.className",
  "menuButton.mobile.variant",
  "menuButton.mobile.size",
  "menuButton.mobile.textColor",
  "menuButton.mobile.className",
  "menuButton.mobile.scrolled.variant",
  "menuButton.mobile.scrolled.size",
  "menuButton.mobile.scrolled.textColor",
  "menuButton.mobile.scrolled.className",
] as const;

export type PageHeaderResetField = (typeof PAGE_HEADER_RESET_FIELDS)[number];

export function isPageHeaderResetField(
  value: unknown,
): value is PageHeaderResetField {
  return (
    typeof value === "string" &&
    (PAGE_HEADER_RESET_FIELDS as readonly string[]).includes(value)
  );
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** Merge appearance patches without replacing unrelated overrides; arrays replace wholesale. */
export function mergePageHeaderPatch(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype" ||
      value === undefined
    ) {
      continue;
    }

    const previous = result[key];
    result[key] =
      isPlainRecord(value) && isPlainRecord(previous)
        ? mergePageHeaderPatch(previous, value)
        : value;
  }

  return result;
}

/** Remove selected override fields without changing the input object. */
export function resetPageHeaderFields(
  data: Record<string, unknown>,
  fields: readonly PageHeaderResetField[],
): Record<string, unknown> {
  const result = { ...data };
  for (const path of fields) {
    if (!isPageHeaderResetField(path)) continue;

    const segments = path.split(".");
    let current = result;
    let found = true;
    for (const segment of segments.slice(0, -1)) {
      const child = current[segment];
      if (!isPlainRecord(child)) {
        found = false;
        break;
      }

      current[segment] = { ...child };
      current = current[segment] as Record<string, unknown>;
    }

    if (found) delete current[segments[segments.length - 1]];
  }

  return result;
}

export const PAGE_HEADER_STYLE_NOTES = [
  "Header position is static, sticky, or fixed. Custom outer width, corner radius, and topOffset apply only to sticky or fixed headers; topOffset is a nonnegative number of pixels. Sticky scrolled styles apply when the header reaches its sticky position; fixed scrolled styles apply after scrolling.",
  "Set useCustomWidth:true to constrain the outer header. width.base and width.xl are objects such as {value:900,unit:'px'} or {value:90,unit:'%'}; values range from 0 to 10000 px or 0 to 100%. Desktop base starts at 1024px and xl at 1280px; mobile has only width.base. Width is clamped to the viewport. fullWidthContent instead controls the content inside the header, not the outer header width.",
  "borderRadius is none, sm, default, md, lg, xl, 2xl, 3xl, or full. Inherit by omitting an override or using resetFields for an existing one; none explicitly turns rounding off.",
  "Header appearance overrides use scrolled, mobile, and mobile.scrolled objects. On mobile, an explicit mobile value takes precedence over desktop; mobile.scrolled takes precedence when scrolled. If the mobile value is absent, desktop scrolled is inherited. Unset width breakpoints inherit the smaller breakpoint.",
  "Set collapseMenuOnOverflow:true to collapse only the desktop navigation when it does not fit. collapsedMenuBehavior is drawer (default), dropdown, expand, or more. More keeps fitting links visible and puts the rest in a hamburger menu. A non-submenu menu item with showOnMobileHeader:true stays visible beside the menu button; only one item should be marked.",
  "Set useCustomMenuButton:true to customize menuButton.variant, size, textColor, or className; menuButton.scrolled, menuButton.mobile, and menuButton.mobile.scrolled provide appearance overrides. Set the flag false to use the standard button while retaining saved custom values.",
  "allowContentAbove permits page elements above the header. Preserve it and all unrelated fields when editing. For an existing override, use resetFields with a supported path to restore inheritance; null may mean an explicit default rather than inheritance. Reset paths are applied after the patch and require merge:true when editing a saved header.",
  "Menu is an array and replaces wholesale. To clear a menu item's appearance override, send the complete menu with that property omitted; preserve the other items, their pinned setting, and their styles.",
] as const;
