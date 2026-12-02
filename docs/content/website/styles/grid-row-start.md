---
description: "What Grid Row Start does on a page block, when to use it, its values, and the CSS it writes."
---

# Grid Row Start

**Grid Row Start** sets the horizontal grid line where this block starts.

**Grid Row Start** is in the **Layout** group in **Inspect**.

## When to use it

- Place a block in the second row.
- Let a tall image start in the first row.
- Build an overlapping layout.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Grid Row Start**.
3. Select the child block of a grid.
4. Choose a line number, or **Auto**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto**, or a line number: `-2`, `-1`, or `1` to `13`. Line `1` is the top edge of the first row. A negative number counts from the bottom. The default when you add the style is **Auto**.

### Good to know

- If the grid has no explicit rows, new rows are created for you as items need them.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
grid-row-start: 2;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Grid Row End](/docs/website/styles/grid-row-end)
- [Grid Column Start](/docs/website/styles/grid-column-start)
- [Grid Template Rows](/docs/website/styles/grid-template-rows)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`grid-row-start` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/grid-row-start)
