---
description: Loop Container block. The inner blocks, repeated for each item in a list.
---

# Loop Container

**Loop Container** repeats the blocks inside it once for every item in a list. The canvas reads "For each item in value". Use it for anything made of repeated rows or cards.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Value** | A JavaScript expression that gives a list. It is required. If it is not a list, the block shows **NOT ARRAY** on the page. |
| **Item name** | The name the current item has inside the loop. Optional. If you leave it empty, it is `_item`. It must be a valid name, such as `item`, `item1`, or `_item1`. |
| **Skip** | How many items to skip from the beginning. Optional. A whole number, zero or more. |
| **Take** | The most items to show. Optional. A whole number, zero or more. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

## What a new block looks like

- An empty loop. The block lays out its items in a flex box in a column, with a gap.

## Good to know

- On the canvas, the loop shows the first item and a few extra copies, so you can see the layout. The real page shows every item.
- Use **Skip** and **Take** together to show a slice, such as the first three items, with **Take** `3`.
- Inside the loop, use the **Item name** to read the item. It works the same as the **[Loop](/docs/communications/templates/emails/blocks/loop)** in the email builder.

## Styles

**Loop Container** uses the shared style list. These are the ones you will reach for most:

- [Display](/docs/website/styles/display)
- [Flex Direction](/docs/website/styles/flex-direction)
- [Gap](/docs/website/styles/gap)
- [Width](/docs/website/styles/width)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Conditional Container](/docs/website/blocks/conditional-container)
- [Catalog value](/docs/website/blocks/catalog-value)
- [Container](/docs/website/blocks/container)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
