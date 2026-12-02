---
description: "What Text Color does on a page block, when to use it, its values, and the CSS it writes."
---

# Text Color

**Text Color** sets the color of the text inside the block. It is inherited by everything inside the block that does not set its own color, so setting it on a container recolors the headings and text inside.

**Text Color** is in the **Typography** group in **Inspect**.

## When to use it

- Make a heading stand out with your **Primary** brand color.
- Switch to a light color for text that sits on a dark photo or a dark section.
- Soften supporting text with **Muted text** so the main message reads first.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Text Color**.
3. Click the color swatch.
4. Pick one of your brand colors, **Transparent**, **Current color**, or choose a custom color.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Your brand colors come first: **Background**, **Text**, **Border**, **Card**, **Card text**, **Popover**, **Popover text**, **Primary**, **Primary text**, **Secondary**, **Secondary text**, **Muted**, **Muted text**, **Accent**, **Accent text**, **Destructive**, and **Destructive text**. After those: **Transparent**, **Current color**, and a custom color you pick yourself.

The default when you add the style is the **Text** brand color.

### Good to know

- Prefer a brand color to a custom one. When you change the brand later, every block that uses it follows.
- Check contrast. Light gray text on a white background is hard to read, and more so on a phone in sunlight.
- Pairs are built for each other: **Primary text** is made to sit on **Primary**, **Card text** on **Card**, and so on.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
color: hsl(0 0% 100%);
```

A brand color is written as a reference to that brand color, so it changes when the brand does. A custom color is written as the color itself.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Color](/docs/website/styles/background-color)
- [Font Family](/docs/website/styles/font-family)
- [Text Shadow](/docs/website/styles/text-shadow)
- [Opacity](/docs/website/styles/opacity)
- [Hover effects](/docs/website/guides/hover-effects)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`color` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/color)
