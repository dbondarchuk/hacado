---
description: Fluid Layout block. The free-form grid used as the page body.
---

# Fluid Layout

**Fluid Layout** is a free-form canvas. You drag blocks to any place on a grid, resize them, and rotate them. It keeps a separate arrangement for desktop, tablet, and mobile, so a page can be laid out freely at every size.

## Where it goes

Only inside **Page Layout**, as the body of a page. You cannot drop it into another block.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

**Fluid Layout** has no fields of its own. Its settings are Quick Settings and styles. The handles you use to arrange blocks are described in **[Working with blocks](/docs/website/blocks/working-with-blocks)**.

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Padding** | **None**, **Small**, **Medium**, **Large**, **X-Large**. |
| **Width** | **Full width** or **Contained**. |

## What a new block looks like

- `100%` wide, at least `16rem` tall, with a row height of `24` and a gap of `8`.

## Good to know

- The help bar over the layout shows which size you are arranging: **Desktop**, **Tablet**, **Mobile**, or **Mobile landscape**. A size you have not arranged follows the larger one automatically. **Reset layout** returns a size to automatic.
- Hold Ctrl while dragging to drop a block into a container inside the layout. Release Ctrl to place it on the grid.
- Arrow keys move the selected block one cell. Shift with the arrows moves two cells. Alt turns off snapping.
- Offers **[Background Video](/docs/website/styles/background-video)** in addition to the shared styles.

## Styles

**Fluid Layout** uses the shared style list. These are the ones you will reach for most:

- [Padding](/docs/website/styles/padding)
- [Min Height](/docs/website/styles/min-height)
- [Background Color](/docs/website/styles/background-color)
- [Max Width](/docs/website/styles/max-width)

It also offers [Background Video](/docs/website/styles/background-video), which most blocks do not.

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Page Layout](/docs/website/blocks/page-layout)
- [Container](/docs/website/blocks/container)
- [Grid Container](/docs/website/blocks/grid-container)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
