---
description: "What Border Width does on a page block, when to use it, its values, and the CSS it writes."
---

# Border Width

**Border Width** sets how thick the border is.

**Border Width** is in the **Border** group in **Inspect**.

## When to use it

- Outline a card with a thin line.
- Draw a line only along the bottom of a heading.
- Make a button's border thicker on hover.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Border** group and click **+** to add **Border Width**.
3. Choose **All** to set one width for every side, or **Individual** for **Top**, **Right**, **Bottom**, and **Left**.
4. Type a number and pick a unit.
5. Make sure a **[Border Style](/docs/website/styles/border-style)** is set, and choose a **[Border Color](/docs/website/styles/border-color)**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number with a unit: **px**, **rem**, **%**, **vh**, or **vw**, for all sides at once, or for each side. The default when you add the style is `1px`.

### Good to know

- A border needs three things to show: a width, a style, and a color. If you cannot see a border, check the other two.
- A border adds to the size of the block. For a button that grows on hover, that can make the neighbors shift.
- For a single line below a heading, use **Individual** and set only **Bottom**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
border-width: 1px;
```

With **Individual**, each side you set is its own line, such as `border-bottom-width: 2px;`.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Border Style](/docs/website/styles/border-style)
- [Border Color](/docs/website/styles/border-color)
- [Border Radius](/docs/website/styles/border-radius)
- [Box Shadow](/docs/website/styles/box-shadow)
- [Hover effects](/docs/website/guides/hover-effects)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`border-width` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/border-width)
