---
description: "What Letter Spacing does on a page block, when to use it, its values, and the CSS it writes."
---

# Letter Spacing

**Letter Spacing** sets the space between letters.

**Letter Spacing** is in the **Typography** group in **Inspect**.

## When to use it

- Open up small uppercase labels so they are easier to read.
- Give a wide, airy look to a short heading.
- Fine-tune a heading that looks cramped.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Letter Spacing**.
3. Type a number and pick a unit.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. The default when you add the style is `0rem`, which is the normal spacing.

### Good to know

- Use small values. `0.05rem` to `0.15rem` is visible; `0.5rem` is dramatic.
- Pair wide spacing with **Text Transform** set to **Uppercase** for a classic label style.
- Do not add spacing to long paragraphs. It slows reading.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
letter-spacing: 0.1rem;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Word Spacing](/docs/website/styles/word-spacing)
- [Text Transform](/docs/website/styles/text-transform)
- [Font Size](/docs/website/styles/font-size)
- [Line Height](/docs/website/styles/line-height)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`letter-spacing` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/letter-spacing)
