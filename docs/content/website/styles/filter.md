---
description: "What Filter does on a page block, when to use it, its values, and the CSS it writes."
---

# Filter

**Filter** applies a visual effect to the whole block: blur, brightness, contrast, color changes, and more.

**Filter** is in the **Effects** group in **Inspect**.

## When to use it

- Turn a photo to black and white until the visitor points at it.
- Blur a block to hide it behind a popup.
- Brighten or darken an image without editing the file.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Filter**.
3. Choose a preset, or choose **Custom**.
4. With **Custom**, click **Add Function**. Choose a **Function Type** and set its **Values**. Add as many as you need.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Presets: **None**, **Blur 1px**, **Blur 2px**, **Blur 4px**, **Brightness 50%**, **Brightness 90%**, **Brightness 110%**, **Brightness 150%**, **Contrast 50%**, **Contrast 150%**, **Grayscale 100%**, **Hue Rotate 90°**, **Invert 100%**, **Saturate 50%**, **Saturate 150%**, and **Sepia 100%**.

**Custom** functions: **Blur**, **Brightness**, **Contrast**, **Grayscale**, **Hue Rotate**, **Invert**, **Opacity**, **Saturate**, and **Sepia**.

### Good to know

- A filter applies to the block and everything in it, including text.
- A grayscale image that becomes colored on hover is a nice effect for a gallery. Put **Grayscale 100%** on the base, nothing on **Hover**, and add a **[Transition](/docs/website/styles/transition)** such as **Filter 0.5s Ease**.
- **None** writes no CSS at all, so it does not cancel a filter set by another variant. To remove a filter on hover, use **Custom** and set the same function to its neutral value, such as **Grayscale** `0` or **Blur** `0`.
- To blur what is behind a block, not the block itself, use **[Backdrop Filter](/docs/website/styles/backdrop-filter)**.
- Big blurs are costly for slow phones. Keep them small, or use them on small blocks.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
filter: grayscale(100%);
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Backdrop Filter](/docs/website/styles/backdrop-filter)
- [Transition](/docs/website/styles/transition)
- [Opacity](/docs/website/styles/opacity)
- [Background Blend Mode](/docs/website/styles/background-blend-mode)
- [Hover effects](/docs/website/guides/hover-effects)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`filter` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/filter)
