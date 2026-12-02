---
description: "What Flex Grow does on a page block, when to use it, its values, and the CSS it writes."
---

# Flex Grow

**Flex Grow** sets how much of the free space in a flex row or column this child takes.

**Flex Grow** is in the **Layout** group in **Inspect**.

## When to use it

- Make a search box fill the space next to a button.
- Share a row between three columns evenly with `1` each.
- Push the last item to the end of the row.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Flex Grow**.
3. Select the child block.
4. Type a number.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number, `0` or more. `0` means do not grow. A child with `2` takes twice as much of the spare space as a child with `1`. The default when you add the style is `0`.

### Good to know

- Only the free space is shared. The sizes the children start at still count. To share a row exactly evenly, give every child **Flex Grow** `1` and **[Flex Basis](/docs/website/styles/flex-basis)** `0%`.
- Only works inside a flex block.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
flex-grow: 1;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Flex Shrink](/docs/website/styles/flex-shrink)
- [Flex Basis](/docs/website/styles/flex-basis)
- [Width](/docs/website/styles/width)
- [Gap](/docs/website/styles/gap)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`flex-grow` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/flex-grow)
