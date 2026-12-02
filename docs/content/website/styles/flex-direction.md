---
description: "What Flex Direction does on a page block, when to use it, its values, and the CSS it writes."
---

# Flex Direction

**Flex Direction** sets whether the children of a flex block sit in a row or in a column.

**Flex Direction** is in the **Layout** group in **Inspect**.

## When to use it

- Place an icon and its text side by side (**Row**).
- Stack a heading, text, and button on top of each other (**Column**).
- Flip the order of two items on a phone with **Row Reverse** or **Column Reverse**.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Flex Direction**.
3. Set **[Display](/docs/website/styles/display)** to **Flex** on the same block.
4. Choose a direction from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Row**, **Row Reverse**, **Column**, or **Column Reverse**. The default when you add the style is **Row**.

The direction decides which way is the main axis. **[Justify Content](/docs/website/styles/justify-content)** works along the main axis. **[Align Items](/docs/website/styles/align-items)** works across it.

### Good to know

- A common pattern is a row on large screens and a column on phones: set **Column** as the base, then add an **MD** variant with **Row**.
- With **Row Reverse** or **Column Reverse**, the document order does not change, only how it looks. Screen readers still read in the original order.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
display: flex;
flex-direction: column;
```

The first line comes from **Display**.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Display](/docs/website/styles/display)
- [Flex Wrap](/docs/website/styles/flex-wrap)
- [Justify Content](/docs/website/styles/justify-content)
- [Align Items](/docs/website/styles/align-items)
- [Gap](/docs/website/styles/gap)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`flex-direction` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/flex-direction)
