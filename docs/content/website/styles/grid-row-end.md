---
description: "What Grid Row End does on a page block, when to use it, its values, and the CSS it writes."
---

# Grid Row End

**Grid Row End** sets the horizontal grid line where this block ends.

**Grid Row End** is in the **Layout** group in **Inspect**.

## When to use it

- Make an image take two rows.
- Let a sidebar run down the whole grid with `-1`.
- Build a layout with a tall block next to two short ones.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Grid Row End**.
3. Select the child block of a grid.
4. Choose a line number, or **Auto**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto**, or a line number: `-2`, `-1`, or `1` to `13`. A block that starts at line `1` and ends at line `3` spans two rows. The default when you add the style is **Auto**.

### Good to know

- As with columns, the end line is not included.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
grid-row-end: 3;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Grid Row Start](/docs/website/styles/grid-row-start)
- [Grid Column End](/docs/website/styles/grid-column-end)
- [Grid Template Rows](/docs/website/styles/grid-template-rows)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`grid-row-end` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/grid-row-end)
