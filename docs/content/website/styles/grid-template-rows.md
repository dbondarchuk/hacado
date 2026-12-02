---
description: "What Grid Template Rows does on a page block, when to use it, its values, and the CSS it writes."
---

# Grid Template Rows

**Grid Template Rows** sets the rows of a grid: how many there are and how tall each one is.

**Grid Template Rows** is in the **Layout** group in **Inspect**.

## When to use it

- Set a fixed height for each of two rows in a grid.
- Make one row take the rest of the space.
- Build a dashboard-style layout.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Grid Template Rows**.
3. Set **[Display](/docs/website/styles/display)** to **Grid** on the same block.
4. Type a value into the field, or click the grid button beside it to open the layout helper.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Text that follows the CSS grid syntax. The default when you add the style is `repeat(auto-fit, minmax(150px, 1fr))`.

Some examples:

- `repeat(2, 1fr)`: two equal rows.
- `auto 1fr`: a row as tall as its content, then a row that takes the rest.
- `100px auto`: a 100-pixel row, then a row as tall as its content.

### Good to know

- Rows are often left unset. The grid makes rows as they are needed, and each is as tall as its content.
- To let new rows be created by a rule, see **[Grid Auto Flow](/docs/website/styles/grid-auto-flow)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
grid-template-rows: auto 1fr;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Grid Template Columns](/docs/website/styles/grid-template-columns)
- [Grid Auto Flow](/docs/website/styles/grid-auto-flow)
- [Gap](/docs/website/styles/gap)
- [Min Height](/docs/website/styles/min-height)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`grid-template-rows` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/grid-template-rows)
