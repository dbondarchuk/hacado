---
description: "What Word Spacing does on a page block, when to use it, its values, and the CSS it writes."
---

# Word Spacing

**Word Spacing** sets the space between words.

**Word Spacing** is in the **Typography** group in **Inspect**.

## When to use it

- Loosen a short, spaced-out headline.
- Compensate for a font whose word gaps look tight.
- Tighten a heading where the gaps feel too wide.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Word Spacing**.
3. Type a number and pick a unit.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. The default when you add the style is `0.3rem`, which is wider than normal. Change it to the value you want.

### Good to know

- It rarely needs to be set. If it is off, check **Letter Spacing** first.
- On a justified paragraph, the browser changes the space between words itself.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
word-spacing: 0.3rem;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Letter Spacing](/docs/website/styles/letter-spacing)
- [Text Alignment](/docs/website/styles/text-align)
- [White Space](/docs/website/styles/white-space)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`word-spacing` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/word-spacing)
