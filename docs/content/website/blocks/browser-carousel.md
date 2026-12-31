---
description: Browser carousel block. A carousel framed like a browser window.
---

# Browser carousel

**Browser carousel** shows screenshots inside a picture of a browser window, with tabs and dots to move between them. Use it to show off how a product or a website looks.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Slides** | The pictures. Each slide has a **Tab label**, a **Mobile tab label**, an **Image URL**, and an **Address bar** text for the fake address line. Use the grip to **Reorder**, **Remove slide** to delete, and **Add slide** to add. |
| **Show tab bar** | Shows a tab for each slide. |
| **Show dot indicators** | Shows a dot for each slide. |
| **Show browser frame (window chrome)** | Draws the browser window around the slides. |
| **Auto-advance interval** | Milliseconds between slides, from `0` to `20000` in steps of `500`. `0` turns auto-advance off. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

## What a new block looks like

- Sample slides with placeholder pictures. Tabs, dots, and the browser frame on. Auto-advance every `6000` ms.

## Good to know

- Use screenshots with the same shape, so the frame does not change size between slides.
- Turn off the tabs and dots on a small block. They take room from the screenshot.
- On a phone, each tab shows **Mobile tab label**. Leave that field empty to keep **Tab label**. On a larger screen, tabs always show **Tab label**.

## Styles

**Browser carousel** uses the shared style list. These are the ones you will reach for most:

- [Max Width](/docs/website/styles/max-width)
- [Margin](/docs/website/styles/margin)
- [Box Shadow](/docs/website/styles/box-shadow)
- [Border Radius](/docs/website/styles/border-radius)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Carousel](/docs/website/blocks/carousel)
- [Image](/docs/website/blocks/image)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
