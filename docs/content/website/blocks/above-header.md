---
description: Above-header content block. A bar that sits above the page header.
---

# Above-header content

**Above-header content** is a bar that sits above the header on that page. Use it for an announcement, an offer, or a short link that should appear before the logo and menu.

It is not a sticky banner. A **[Sticky banner](/docs/website/blocks/sticky-banner)** floats on the window. This block is part of the header stack: the header sits under it, and sticky or fixed headers move down so they do not cover it.

## Where it goes

Pages only, not footers. Only at the top level of a page. You add it from the **Page elements** tab, not from the blocks list. A page can have one.

The header on that page must have **Allow content above header** turned on. See **[Header style](/docs/website/headers/style)**.

## Before you start

1. Open **Appearance**, then **Headers**, and open the header the page uses.
2. On **Style**, turn on **Allow content above header**.
3. Click **Save**.

![The Allow content above header switch, turned on](/img/website/headers-allow-content-above.png)

If the switch is off, the bar does not show on the site. In the builder, **Page elements** shows a warning with a **Header settings** link.

![The warning that Allow content above header is off, with a Header settings link](/img/website/above-header-header-warning.png)

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Position** | **Static** scrolls away with the page. **Sticky** stays at the top of the window. Sticky and fixed headers sit under the bar while it is visible. A fixed header still overlays the page below. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Font Family** | The typeface for text inside the bar. |
| **Text Color** | The color of that text. |

## What a new block looks like

- **Static**, full width, with your **Primary** background color.
- A megaphone icon and the line **Announcement banner message goes here.**, centered, in the primary foreground color.

![A new Above-header content bar in the editor](/img/website/above-header-editor.png)

On the site the bar sits above the header. With a fixed header over a large picture, the bar is the first thing at the top of the window, and the header stays under it.

![The announcement bar above the header on the home page](/img/website/above-header-on-site.png)

Replace the default sentence with your own message. Click the text on the canvas to type.

## Add one

1. Open the page from **Pages**.
2. Click **Page elements**.
3. Click **Add page element**.
4. Choose **Above-header content**.

![The Add page element menu, with Popup, Sticky banner, and Above-header content](/img/website/add-page-element-menu.png)

The builder opens the bar in its own editor. **Back to page** returns you to the page body. The icon and text inside are normal blocks, so you edit them as in **[Working with blocks](/docs/website/blocks/working-with-blocks)**.

## Good to know

- Turn on **Allow content above header** on every header that should show the bar. The setting is on the header. The content is on the page, so two pages that share a header can show different messages.
- You can add only one above-header element per page. After that, **Above-header content** in **Add page element** is off.
- Keep the message to one line when you can. The bar takes space above the header on every screen.
- A **Sticky banner** set to **Top** can overlap this bar. Check them together in **Preview**.

## Styles

**Above-header content** uses the shared style list. These are the ones you will reach for most:

- [Background Color](/docs/website/styles/background-color)
- [Text Color](/docs/website/styles/color)
- [Font Family](/docs/website/styles/font-family)
- [Width](/docs/website/styles/width)
- [Padding](/docs/website/styles/padding)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Header style](/docs/website/headers/style)
- [Sticky banner](/docs/website/blocks/sticky-banner)
- [Popup](/docs/website/blocks/popup)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
