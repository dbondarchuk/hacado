---
description: "What Grid Column Start does on a page block, when to use it, its values, and the CSS it writes."
---

# Grid Column Start

**Grid Column Start** sets the vertical grid line where this block starts. Together with **Grid Column End**, it places one block in a grid.

**Grid Column Start** is in the **Layout** group in **Inspect**.

## When to use it

- Make a feature card start at the first column.
- Begin a block part-way along the grid.
- Leave a gap before an item.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Grid Column Start**.
3. Select the child block of a grid.
4. Choose a line number, or **Auto**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto**, or a line number: `-2`, `-1`, or `1` to `13`. Lines are counted from the left, so line `1` is the left edge of the first column and line `2` is the edge between the first and second. A negative number counts from the right: `-1` is the last line.

The default when you add the style is **Auto**.

### Good to know

- A block starting at line `1` and ending at line `-1` spans every column.
- Pick a start that is before the end. When they are the same, the block spans one column.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
grid-column-start: 1;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Grid Column End](/docs/website/styles/grid-column-end)
- [Grid Row Start](/docs/website/styles/grid-row-start)
- [Grid Template Columns](/docs/website/styles/grid-template-columns)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`grid-column-start` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/grid-column-start)
