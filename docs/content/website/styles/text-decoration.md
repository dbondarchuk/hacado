---
description: "What Text Decoration does on a page block, when to use it, its values, and the CSS it writes."
---

# Text Decoration

**Text Decoration** adds a line on the text: under it, over it, or through it.

**Text Decoration** is in the **Typography** group in **Inspect**.

## When to use it

- Remove the underline from a link that is styled as a button.
- Strike through an old price next to the new one.
- Underline a phrase to draw the eye.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Text Decoration**.
3. Choose **None**, **Underline**, **Overline**, or **Line Through**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**None**, **Underline**, **Overline**, or **Line Through**. The default when you add the style is **None**.

### Good to know

- Underline signals a link to most visitors. Do not underline text that is not a link unless you mean it.
- To underline on hover only, set **None** as the base and add a **Hover** variant with **Underline**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
text-decoration: underline;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Text Color](/docs/website/styles/color)
- [Font Weight](/docs/website/styles/font-weight)
- [Cursor](/docs/website/styles/cursor)
- [Hover effects](/docs/website/guides/hover-effects)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`text-decoration` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/text-decoration)
