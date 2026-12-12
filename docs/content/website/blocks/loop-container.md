---
description: Loop Container block. The inner blocks, repeated for each item in a list.
---

# Loop Container

**Loop Container** repeats the blocks inside it once for every item in a list. The canvas reads "For each item in value".

For a new list on a page or in a footer, mark the item block **[Repeatable](/docs/website/pages/repeatable)** instead. **Repeatable** also has **Skip** and **Take**. Keep **Loop Container** when the page already uses a loop.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Value** | An expression that gives a list, such as `payments.filter(payment => payment.isDeposit)`. It is required. If it is not a list, or the expression fails, the block shows **NOT ARRAY** on the page. Expressions use a safe JavaScript-like syntax; see **[Using logic expressions](/docs/how-to-guides/templates/logic-expressions)**. |
| **Item name** | The name the current item has inside the loop. Optional. If you leave it empty, it is `_item`. It must be a valid name, such as `item`, `item1`, or `_item1`. |
| **Skip** | How many items to skip from the beginning. Optional. A whole number, zero or more. |
| **Take** | The most items to show. Optional. A whole number, zero or more. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

## What a new block looks like

- An empty loop. The block lays out its items in a flex box in a column, with a gap.

## The current item

Inside the loop, the blocks read the current item by its **Item name**. With the default name, a field of the item is `{{ _item.name }}`.

The loop also gives each item its position, counting from 1. The name is the **Item name** followed by `Index`:

| Item name     | Position          |
| ------------- | ----------------- |
| empty         | `{{ _itemIndex }}` |
| `service`     | `{{ serviceIndex }}` |

A numbered list row:

```
{{ serviceIndex }}. {{ service.name }}
```

The position counts the items that are shown. With **Skip** `2`, the first item on the page is still `1`.

### Styles that change per item

A style inside the loop can use the item or its position with an **[expression](/docs/website/pages/styles#expressions)**. For a masonry-style gallery, open **Height** on the image, click **fx**, and enter:

```
mediaIndex % 3 === 1 ? "20rem" : mediaIndex % 3 === 2 ? "14rem" : "17rem"
```

Every item gets its own height in a repeating pattern of three.

## Good to know

- On the canvas, the loop shows the first three items so you can see the layout, each with its own position. The real page shows every item.
- Use **Skip** and **Take** together to show a slice, such as the first three items, with **Take** `3`.
- Inside the loop, use the **Item name** to read the item. It works the same as the **[Loop](/docs/communications/templates/emails/blocks/loop)** in the email builder.
- **Loop Container** is the list block in the email builder. On a page, prefer **[Repeatable](/docs/website/pages/repeatable)**. Use **Skip** and **Take** on **Repeatable** when you need a slice.

## Styles

**Loop Container** uses the shared style list. These are the ones you will reach for most:

- [Display](/docs/website/styles/display)
- [Flex Direction](/docs/website/styles/flex-direction)
- [Gap](/docs/website/styles/gap)
- [Width](/docs/website/styles/width)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Repeatable](/docs/website/pages/repeatable)
- [Conditional Container](/docs/website/blocks/conditional-container)
- [Catalog value](/docs/website/blocks/catalog-value)
- [Media](/docs/website/blocks/media)
- [Container](/docs/website/blocks/container)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
