---
description: "What Background Blend Mode does on a page block, when to use it, its values, and the CSS it writes."
---

# Background Blend Mode

**Background Blend Mode** sets how the background image mixes with the background color behind it.

**Background Blend Mode** is in the **Background** group in **Inspect**.

## When to use it

- Tint a photo with your brand color.
- Make a black and white photo take on a color.
- Darken a photo so white text reads better.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Background** group and click **+** to add **Background Blend Mode**.
3. Set both a **[Background Image](/docs/website/styles/background-image)** and a **[Background Color](/docs/website/styles/background-color)**.
4. Choose a blend mode from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Normal**, **Multiply**, **Screen**, **Overlay**, **Darken**, **Lighten**, **Color Dodge**, **Color Burn**, **Hard Light**, **Soft Light**, **Difference**, **Exclusion**, **Hue**, **Saturation**, **Color**, **Luminosity**, **Initial**, or **Inherit**. The default when you add the style is **Normal**.

**Multiply** darkens the image with the color. **Screen** lightens it. **Overlay** boosts contrast and tints. **Color** keeps the image's brightness and takes the color's hue.

### Good to know

- **Multiply** with a dark color is the fastest way to make a photo dark enough for white text.
- It needs both an image and a color. With one of them missing, nothing changes.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
background-blend-mode: multiply;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Image](/docs/website/styles/background-image)
- [Background Color](/docs/website/styles/background-color)
- [Background Color Opacity](/docs/website/styles/background-color-opacity)
- [Filter](/docs/website/styles/filter)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`background-blend-mode` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/background-blend-mode)
