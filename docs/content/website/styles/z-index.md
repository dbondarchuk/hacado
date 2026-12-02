---
description: "What Z-Index does on a page block, when to use it, its values, and the CSS it writes."
---

# Z-Index

**Z-Index** sets which block is painted on top when two blocks overlap. A higher number is closer to the visitor.

**Z-Index** is in the **Layout** group in **Inspect**.

## When to use it

- Put a text block above a decorative image behind it.
- Keep a sticky header above the content that scrolls under it.
- Send a block behind another with a negative number.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Z-Index**.
3. Type a whole number.
4. Make sure the block's **[Position](/docs/website/styles/position)** is not **Static**. Otherwise the number has no effect.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A whole number from `-9999` to `9999`. The default when you add the style is `0`.

### Good to know

- Z-index only compares blocks that overlap. A header at `10` is enough. You do not need `9999`.
- In a **Fluid Layout**, use the layer buttons around the selected block (**Bring forward**, **Send backward**, **Bring to front**, **Send to back**) instead. See **[Working with blocks](/docs/website/blocks/working-with-blocks)**.
- A block with **Opacity** below 100% or a **Transform** makes its own layer, which can change how it stacks.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
z-index: 10;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Position](/docs/website/styles/position)
- [Inset](/docs/website/styles/inset)
- [Opacity](/docs/website/styles/opacity)
- [Transform](/docs/website/styles/transform)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`z-index` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/z-index)
