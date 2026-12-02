---
description: "What Border Color does on a page block, when to use it, its values, and the CSS it writes."
---

# Border Color

**Border Color** sets the color of the border.

**Border Color** is in the **Border** group in **Inspect**.

## When to use it

- Match the border of a card to your brand.
- Make a border subtle with a light **Border** color.
- Change the color of a border on focus or hover.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Border** group and click **+** to add **Border Color**.
3. Choose **All** or **Individual** to set one color or one per side.
4. Click a swatch and pick a brand color or a custom color.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A color: one of your brand colors, **Transparent**, **Current color**, or a custom color. The default when you add the style is **Primary**.

### Good to know

- Use the **Border** brand color for quiet dividers, so they follow your brand.
- To animate a border color on hover, add a **Hover** variant and a **[Transition](/docs/website/styles/transition)** on the base.
- A form field should show a clear border color on **Focus**. That is how keyboard visitors know where they are.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
border-color: var(--value-border-color);
```

The example is a brand color.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Border Width](/docs/website/styles/border-width)
- [Border Style](/docs/website/styles/border-style)
- [Box Shadow](/docs/website/styles/box-shadow)
- [Transition](/docs/website/styles/transition)
- [Hover effects](/docs/website/guides/hover-effects)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`border-color` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/border-color)
