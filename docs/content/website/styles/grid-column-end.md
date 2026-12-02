---
description: "What Grid Column End does on a page block, when to use it, its values, and the CSS it writes."
---

# Grid Column End

**Grid Column End** sets the vertical grid line where this block ends.

**Grid Column End** is in the **Layout** group in **Inspect**.

## When to use it

- Stretch a block across two or three columns.
- Make a block run to the right edge (`-1`).
- Build a banner row inside a grid.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Grid Column End**.
3. Select the child block of a grid.
4. Choose a line number, or **Auto**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto**, or a line number: `-2`, `-1`, or `1` to `13`. The block ends at the edge you pick. A block that starts at line `1` and ends at line `3` spans two columns. The default when you add the style is **Auto**.

### Good to know

- The end line is not included. A block from line `1` to line `3` covers columns 1 and 2.
- Use `-1` to reach the last column, no matter how many columns there are.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
grid-column-end: -1;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Grid Column Start](/docs/website/styles/grid-column-start)
- [Grid Row End](/docs/website/styles/grid-row-end)
- [Grid Template Columns](/docs/website/styles/grid-template-columns)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`grid-column-end` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/grid-column-end)
