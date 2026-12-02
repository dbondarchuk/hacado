---
description: "What Background Color does on a page block, when to use it, its values, and the CSS it writes."
---

# Background Color

**Background Color** sets the color behind the block's content.

**Background Color** is in the **Background** group in **Inspect**.

## When to use it

- Give a section a calm color of its own.
- Make a button stand out with **Primary**.
- Put a see-through color over a photo so text on it is easier to read.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Background** group and click **+** to add **Background Color**.
3. Click the color swatch.
4. Pick one of your brand colors, **Transparent**, **Current color**, or choose a custom color.
5. To make it see-through, add **[Background Color Opacity](/docs/website/styles/background-color-opacity)**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Your brand colors first: **Background**, **Text**, **Border**, **Card**, **Card text**, **Popover**, **Popover text**, **Primary**, **Primary text**, **Secondary**, **Secondary text**, **Muted**, **Muted text**, **Accent**, **Accent text**, **Destructive**, and **Destructive text**. After those: **Transparent**, **Current color**, and a custom color.

The default when you add the style is **Primary**.

### Good to know

- Pick the matching text color from the same pair. Text on **Primary** should be **Primary text**.
- If you also set a **[Background Image](/docs/website/styles/background-image)**, the image is painted on top of the color. The color shows where the image does not cover, or behind a transparent image.
- To change a color on hover, add a variant of this style with the **Hover** state, and a **[Transition](/docs/website/styles/transition)** on the base.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
background-color: hsl(220 90% 56%);
```

A brand color is written as a reference to that brand color.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Color Opacity](/docs/website/styles/background-color-opacity)
- [Background Image](/docs/website/styles/background-image)
- [Text Color](/docs/website/styles/color)
- [Opacity](/docs/website/styles/opacity)
- [Hover effects](/docs/website/guides/hover-effects)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`background-color` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/background-color)
