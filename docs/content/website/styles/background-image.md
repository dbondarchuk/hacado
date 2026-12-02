---
description: "What Background Image does on a page block, when to use it, its values, and the CSS it writes."
---

# Background Image

**Background Image** puts a picture or a gradient behind the content.

**Background Image** is in the **Background** group in **Inspect**.

## When to use it

- Use a photo as the background of a hero.
- Add a smooth color change across a section with a gradient.
- Layer a dark gradient over a photo for readable text.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Background** group and click **+** to add **Background Image**.
3. Choose a **Type**: **None**, **Image URL**, or **Gradient**.
4. For an image, pick the image.
5. For a gradient, choose **Linear** or **Radial**, then set the **Direction** (for a linear gradient) and the **Colors**. **Add Color** adds a stop and **Remove Color** takes one away.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**None** (the default), **Image URL**, or **Gradient**.

A **Linear** gradient has a **Direction**: **To Right**, **To Left**, **To Top**, **To Bottom**, **To Top Right**, **To Top Left**, **To Bottom Right**, **To Bottom Left**, or **Custom angle**, where you type an **Angle** from `0` to `360` degrees. A **Radial** gradient spreads from the center outward.

When you switch to **Gradient**, it starts as a linear gradient from **Primary** to **Secondary**, running to the right.

### Good to know

- A picture is only useful if it is the right size. Use **[Background Size](/docs/website/styles/background-size)** **Cover** so it fills the block, and **[Background Position](/docs/website/styles/background-position)** to choose the part that stays in view.
- To lay a tint over a photo, use a gradient that goes from a see-through dark color to a solid one, or set a **Background Color** with **Background Color Opacity** and a **[Background Blend Mode](/docs/website/styles/background-blend-mode)**.
- Text over a photo is the thing most likely to be hard to read. Check it on a phone.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
background-image: linear-gradient(to right, var(--value-primary-color), var(--value-secondary-color));
```

A gradient from your two brand colors. An image is written as a link to the image file.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Size](/docs/website/styles/background-size)
- [Background Position](/docs/website/styles/background-position)
- [Background Repeat](/docs/website/styles/background-repeat)
- [Background Blend Mode](/docs/website/styles/background-blend-mode)
- [Background Color](/docs/website/styles/background-color)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`background-image` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/background-image)
