---
description: "What Font Style does on a page block, when to use it, its values, and the CSS it writes."
---

# Font Style

**Font Style** sets whether the text is upright or slanted.

**Font Style** is in the **Typography** group in **Inspect**.

## When to use it

- Italicize a quote or a short aside.
- Emphasize one word inside a heading, using **Inline text** with its own style.
- Reset a block back to upright when its parent is italic.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Font Style**.
3. Choose **Normal**, **Italic**, or **Oblique**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Normal** is upright. **Italic** uses the font's italic design if it has one. **Oblique** slants the upright design. The default when you add the style is **Normal**. Each option is shown in its own style in the list.

### Good to know

- Use italic for short stretches. A whole paragraph in italic is harder to read.
- If a font has no italic design, **Italic** and **Oblique** look the same.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
font-style: italic;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Font Weight](/docs/website/styles/font-weight)
- [Font Family](/docs/website/styles/font-family)
- [Text Decoration](/docs/website/styles/text-decoration)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`font-style` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/font-style)
