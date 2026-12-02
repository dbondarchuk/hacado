---
description: "What Text Alignment does on a page block, when to use it, its values, and the CSS it writes."
---

# Text Alignment

**Text Alignment** sets how lines of text sit inside the block.

**Text Alignment** is in the **Typography** group in **Inspect**.

## When to use it

- Center a short heading and its subtitle in a hero.
- Right-align a price or a number.
- Keep long paragraphs left-aligned, so each line starts in the same place.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Text Alignment**.
3. Choose **Left**, **Center**, **Right**, or **Justify**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Left**, **Center**, **Right**, or **Justify**. **Justify** stretches each line to fill the width. The default when you add the style is **Left**.

### Good to know

- It aligns the text inside the block, not the block. To move a whole box, use **[Margin](/docs/website/styles/margin)** or the flex alignment styles.
- Avoid **Justify** in narrow columns. It leaves big gaps between words.
- Center works for one or two lines. A centered paragraph of six lines is tiring to read.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
text-align: center;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Justify Content](/docs/website/styles/justify-content)
- [Align Items](/docs/website/styles/align-items)
- [Margin](/docs/website/styles/margin)
- [Line Height](/docs/website/styles/line-height)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`text-align` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/text-align)
