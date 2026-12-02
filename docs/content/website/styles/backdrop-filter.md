---
description: "What Backdrop Filter does on a page block, when to use it, its values, and the CSS it writes."
---

# Backdrop Filter

**Backdrop Filter** applies an effect to what is behind the block, such as a blur, and not to the block itself.

**Backdrop Filter** is in the **Effects** group in **Inspect**.

## When to use it

- Make a frosted-glass bar over a photo.
- Keep a sticky header readable while the page scrolls underneath.
- Soften the background behind a popup card.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Backdrop Filter**.
3. Give the block a see-through background, for example a **[Background Color](/docs/website/styles/background-color)** with **[Background Color Opacity](/docs/website/styles/background-color-opacity)** below `100`.
4. Choose a preset, or choose **Custom** and add functions.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Presets: **None**, **Blur 1px**, **Blur 2px**, **Blur 4px**, **Brightness 50%**, **Brightness 90%**, **Brightness 110%**, **Brightness 150%**, **Contrast 50%**, **Contrast 150%**, **Grayscale 100%**, **Hue Rotate 90°**, **Invert 100%**, **Saturate 50%**, **Saturate 150%**, and **Sepia 100%**.

**Custom** functions: **Blur**, **Brightness**, **Contrast**, **Grayscale**, **Hue Rotate**, **Invert**, **Opacity**, **Saturate**, and **Sepia**.

### Good to know

- You cannot see the effect when the block has a solid background. The block has to be see-through for what is behind it to show.
- A small blur with a light tint is enough for a frosted look. Larger values make text hard to read.
- Old browsers ignore this style. The block then shows its normal background, so choose a color that works without the blur.
- **None** writes no CSS at all, so it does not cancel a backdrop filter set by another variant.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
backdrop-filter: blur(4px);
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Filter](/docs/website/styles/filter)
- [Background Color Opacity](/docs/website/styles/background-color-opacity)
- [Background Color](/docs/website/styles/background-color)
- [Position](/docs/website/styles/position)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`backdrop-filter` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter)
