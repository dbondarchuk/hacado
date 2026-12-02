---
description: "What Text Shadow does on a page block, when to use it, its values, and the CSS it writes."
---

# Text Shadow

**Text Shadow** draws a soft shadow behind the letters.

**Text Shadow** is in the **Typography** group in **Inspect**.

## When to use it

- Keep white text readable on a busy photo.
- Give a heading a subtle lift off a flat background.
- Create a glow by using a bright color and a larger blur.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Text Shadow**.
3. Set **X Offset** and **Y Offset** to move the shadow right and down.
4. Set **Blur** to soften it.
5. Pick the shadow color. A color with some transparency looks natural.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Four values: **X Offset** (sideways), **Y Offset** (down), **Blur** (how soft), and **Color**. All distances are in `px`. The default when you add the style is `0` sideways, `1px` down, `2px` of blur, and a black at 25% strength.

### Good to know

- Keep it subtle. A shadow should help the text read, not call attention to itself.
- For text on a photo, a dark overlay on the background (see **[Background Color Opacity](/docs/website/styles/background-color-opacity)** and **[Background Image](/docs/website/styles/background-image)**) is more reliable than a shadow.
- There is no spread value for text shadows.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
text-shadow: 0px 1px 2px rgba(0, 0, 0, 0.25);
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Box Shadow](/docs/website/styles/box-shadow)
- [Text Color](/docs/website/styles/color)
- [Background Image](/docs/website/styles/background-image)
- [Filter](/docs/website/styles/filter)
- [Hover effects](/docs/website/guides/hover-effects)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`text-shadow` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/text-shadow)
