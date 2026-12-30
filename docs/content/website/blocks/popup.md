---
description: Popup block. A message in a window above the page.
---

# Popup

**Popup** is a window that opens above the page. It has a title, a subtitle, content, and a row of buttons. Visitors see it automatically, once, or when they click a button.

## Where it goes

Pages only, not footers. Only at the top level of a page. You add it from the **Page elements** tab, not from the blocks list. See **[Working with blocks](/docs/website/blocks/working-with-blocks)**.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Show** | **Always**, **One time**, or **On click**. **Always** opens it on every visit. **One time** opens it once per visitor. **On click** keeps it closed until a button opens it. |
| **Overlay** | The backdrop behind the window: **Blur** or **Default**. |
| **Hide close button** | Removes the close control. Add a button that closes the popup, or the visitor is stuck. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

![The options for Popup](/img/website/popup-show-options.png)

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Width** | **Small**, **Medium**, **Large**, or **Full**. |

## What a new block looks like

- **Always**, with a **Blur** overlay.
- A title, a subtitle, a content area, and a row of buttons, with padding, a background color, rounded corners, and a large soft shadow.

## Good to know

- Give the popup an **ID** in **Basic Properties**. The ID is how a **Button** knows which popup to open.
- A popup that is **Always** shown covers the page every time. Use it sparingly.
- A popup does not take part in the normal page flow. Select it from **Page elements**, not by clicking on the page.

## Styles

**Popup** uses the shared style list. These are the ones you will reach for most:

- [Background Color](/docs/website/styles/background-color)
- [Padding](/docs/website/styles/padding)
- [Border Radius](/docs/website/styles/border-radius)
- [Max Width](/docs/website/styles/max-width)
- [Box Shadow](/docs/website/styles/box-shadow)
- [Gap](/docs/website/styles/gap)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Sticky banner](/docs/website/blocks/sticky-banner)
- [Above-header content](/docs/website/blocks/above-header)
- [Button](/docs/website/blocks/button)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
