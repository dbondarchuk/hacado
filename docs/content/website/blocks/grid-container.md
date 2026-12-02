---
description: Grid Container block. A grid of blocks.
---

# Grid Container

**Grid Container** places its children in rows and columns. By default it makes as many columns as fit, each at least 250 pixels wide, so it is one column on a phone and several on a computer.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

**Grid Container** has no fields of its own. Its settings are Quick Settings and styles.

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Padding** | **None**, **Small**, **Medium**, **Large**, **X-Large**. |
| **Gap** | The space between cells. |
| **Grid Template Columns** | **Auto Fit**, **Auto Fill**, **Two Columns**, **Three Columns**, **Four Columns**, **Sidebar Layout**, **Hero Section**, **Asymmetric (1:2:1)**, **Mixed widths**, **Magazine layout**, **Photo gallery**, **Dashboard grid**, **Three columns (wide center)**, **Five columns**, **Six columns**, or **Twelve columns**. |
| **Justify Content** | **Start**, **Center**, **End**, **Space Between**, **Space Around**, or **Space Evenly**. |
| **Align Items** | **Start**, **Center**, **End**, **Stretch**, or **Baseline**. |
| **Style** | **Plain**, **Card**, **Paper**, **Rounded**, or **Bordered**. |

## What a new block looks like

- A grid with `repeat(auto-fit, minmax(250px, 1fr))` columns and a `1rem` gap.

## Good to know

- **Auto Fit** is the best default. It needs no breakpoints.
- A child can span more than one cell with **[Grid Column Start](/docs/website/styles/grid-column-start)** and **[Grid Column End](/docs/website/styles/grid-column-end)**.
- Offers **[Background Video](/docs/website/styles/background-video)** in addition to the shared styles.

## Styles

**Grid Container** uses the shared style list. These are the ones you will reach for most:

- [Display](/docs/website/styles/display)
- [Grid Template Columns](/docs/website/styles/grid-template-columns)
- [Grid Template Rows](/docs/website/styles/grid-template-rows)
- [Gap](/docs/website/styles/gap)
- [Padding](/docs/website/styles/padding)
- [Justify Items](/docs/website/styles/justify-items)
- [Align Items](/docs/website/styles/align-items)

It also offers [Background Video](/docs/website/styles/background-video), which most blocks do not.

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Container](/docs/website/blocks/container)
- [Fluid Layout](/docs/website/blocks/fluid-layout)
- [Carousel](/docs/website/blocks/carousel)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
