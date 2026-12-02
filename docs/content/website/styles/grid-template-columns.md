---
description: "What Grid Template Columns does on a page block, when to use it, its values, and the CSS it writes."
---

# Grid Template Columns

**Grid Template Columns** sets the columns of a grid: how many there are and how wide each one is.

**Grid Template Columns** is in the **Layout** group in **Inspect**.

## When to use it

- Show cards in three equal columns.
- Make a grid that adds or removes columns as the screen changes size, with no variants.
- Build a layout with a sidebar and a main column.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Grid Template Columns**.
3. Set **[Display](/docs/website/styles/display)** to **Grid** on the same block.
4. Type a value into the field, or click the grid button beside it to open the layout helper.
5. In the helper, choose a type, set its options, and apply it.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Text that follows the CSS grid syntax. The default when you add the style is `repeat(auto-fit, minmax(250px, 1fr))`.

The layout helper offers these types: fixed, responsive, masonry, sidebar, hero, magazine, gallery, dashboard, and custom. Some examples of what they write:

- `repeat(3, 1fr)`: three equal columns.
- `repeat(auto-fit, minmax(250px, 1fr))`: as many columns as fit, each at least 250 pixels wide.
- `250px 1fr`: a 250-pixel sidebar and one column that takes the rest.
- `1fr 2fr`: two columns, the second twice as wide.

`fr` is a share of the free space.

### Good to know

- `repeat(auto-fit, minmax(250px, 1fr))` is the most useful value. Cards wrap by themselves on a phone, with no breakpoints.
- A fixed number of columns, such as three, is cramped on a phone. Use one column as the base and add an **MD** variant for more.
- Space between cells is **[Gap](/docs/website/styles/gap)**, not a margin.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Grid Template Rows](/docs/website/styles/grid-template-rows)
- [Gap](/docs/website/styles/gap)
- [Display](/docs/website/styles/display)
- [Grid Auto Flow](/docs/website/styles/grid-auto-flow)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`grid-template-columns` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/grid-template-columns)
