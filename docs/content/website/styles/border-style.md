---
description: "What Border Style does on a page block, when to use it, its values, and the CSS it writes."
---

# Border Style

**Border Style** sets the kind of line the border is drawn with.

**Border Style** is in the **Border** group in **Inspect**.

## When to use it

- Make a dashed outline for a drop zone or a coupon.
- Use a dotted line as a divider.
- Take a border away at one screen size with **None**.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Border** group and click **+** to add **Border Style**.
3. Choose **All** or **Individual** to set one style or one per side.
4. Choose a style from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Solid**, **Dashed**, **Dotted**, **Double**, **Groove**, **Ridge**, **Inset**, **Outset**, **None**, or **Hidden**. The default when you add the style is **Solid**.

### Good to know

- **Solid** is right for nearly everything. **Groove**, **Ridge**, **Inset**, and **Outset** look old-fashioned.
- A border shows only with a width and a color too. See **[Border Width](/docs/website/styles/border-width)** and **[Border Color](/docs/website/styles/border-color)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
border-style: dashed;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Border Width](/docs/website/styles/border-width)
- [Border Color](/docs/website/styles/border-color)
- [Border Radius](/docs/website/styles/border-radius)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`border-style` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/border-style)
