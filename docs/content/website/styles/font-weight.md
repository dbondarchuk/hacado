---
description: "What Font Weight does on a page block, when to use it, its values, and the CSS it writes."
---

# Font Weight

**Font Weight** sets how heavy the strokes of the text are, from thin to black.

**Font Weight** is in the **Typography** group in **Inspect**.

## When to use it

- Make a heading bold so it holds its place on the page.
- Lighten a large decorative number.
- Add emphasis to a price or a button label.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Font Weight**.
3. Pick a weight from the list. Each one is shown in its own weight.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Normal**, **Bold**, or a number from `100` to `900`, each with a name: **100 (Thin)**, **200 (Extra Light)**, **300 (Light)**, **400 (Regular)**, **500 (Medium)**, **600 (Semi Bold)**, **700 (Bold)**, **800 (Extra Bold)**, and **900 (Black)**. `400` is the same as **Normal**, and `700` is the same as **Bold**. Lower is thinner. Higher is heavier. The default when you add the style is **Normal**.

### Good to know

- A font only has the weights its designer made. If you pick `300` and the font has no light cut, you get the nearest one.
- Use weight more than size to build a hierarchy in small text: `600` for a label and `400` for the text under it.
- Do not set everything to bold. When all text is bold, nothing stands out.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
font-weight: 700;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Font Size](/docs/website/styles/font-size)
- [Font Family](/docs/website/styles/font-family)
- [Font Style](/docs/website/styles/font-style)
- [Letter Spacing](/docs/website/styles/letter-spacing)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`font-weight` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/font-weight)
