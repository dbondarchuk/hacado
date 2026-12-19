---
description: Container block. A box that holds other blocks.
---

# Container

**Container** groups other blocks. By default it stacks them in a column. It is the block to reach for when several blocks should move, look, or lay out together.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

**Container** has no fields of its own. Its settings are Quick Settings and styles.

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Padding** | **None**, **Small**, **Medium**, **Large**, **X-Large**. |
| **Gap** | **None**, **Small**, **Medium**, **Large**, **X-Large**. The space between the children. |
| **Flex Direction** | **Row**, **Column**, **Row Reverse**, or **Column Reverse**. |
| **Flex Wrap** | **No Wrap**, **Wrap**, or **Wrap Reverse**. |
| **Justify Content** | **Start**, **Center**, **End**, **Space Between**, **Space Around**, or **Space Evenly**. |
| **Align Items** | **Start**, **Center**, **End**, **Stretch**, or **Baseline**. |
| **Style** | **Plain**, **Card**, **Paper**, **Rounded**, or **Bordered**. |
| **Width** | **Contained**, **Full Width**, **Small**, **Medium**, or **Large**. |

## What a new block looks like

- A flex box in a column, `100%` wide, with padding and a `0.5rem` gap.

## Good to know

- A container with a **Style** of **Card** is the quickest way to make a card.
- To lay several blocks in a row that wraps on a phone, set **Flex Direction** to **Row** and **Flex Wrap** to **Wrap**. See **[Layout recipes](/docs/website/guides/layout-recipes)**.
- Need a grid instead? Use **Grid Container**.
- Use **[Background Video](/docs/website/styles/background-video)** to play a video behind the container's content.

## Styles

**Container** uses the shared style list. These are the ones you will reach for most:

- [Display](/docs/website/styles/display)
- [Flex Direction](/docs/website/styles/flex-direction)
- [Gap](/docs/website/styles/gap)
- [Padding](/docs/website/styles/padding)
- [Background Color](/docs/website/styles/background-color)
- [Border Radius](/docs/website/styles/border-radius)
- [Max Width](/docs/website/styles/max-width)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Grid Container](/docs/website/blocks/grid-container)
- [Inline Container](/docs/website/blocks/inline-container)
- [Page Hero](/docs/website/blocks/page-hero)
- [Fluid Layout](/docs/website/blocks/fluid-layout)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
