---
description: "What Grid Auto Flow does on a page block, when to use it, its values, and the CSS it writes."
---

# Grid Auto Flow

**Grid Auto Flow** sets whether new children of a grid fill row by row or column by column.

**Grid Auto Flow** is in the **Layout** group in **Inspect**.

## When to use it

- Fill a grid down the columns instead of across the rows.
- Fill the holes left by items that span several cells (**Dense**).
- Keep reading order natural in a list of cards.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Grid Auto Flow**.
3. Set **[Display](/docs/website/styles/display)** to **Grid** on the same block.
4. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Row**, **Column**, **Dense**, **Row Dense**, or **Column Dense**. The default when you add the style is **Row**.

- **Row** fills each row before starting the next.
- **Column** fills each column before starting the next.
- **Dense** (and **Row Dense**, **Column Dense**) go back and fill earlier gaps with later, smaller items.

### Good to know

- **Dense** changes the visual order: a later item can appear before an earlier one. Do not use it where the order tells a story.
- Most grids never need this. **Row** is what you want unless you have items that span several cells.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
grid-auto-flow: row dense;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Grid Template Columns](/docs/website/styles/grid-template-columns)
- [Grid Column Start](/docs/website/styles/grid-column-start)
- [Grid Column End](/docs/website/styles/grid-column-end)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`grid-auto-flow` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/grid-auto-flow)
