---
description: "What Text Transform does on a page block, when to use it, its values, and the CSS it writes."
---

# Text Transform

**Text Transform** changes the case of the text on the page without changing the words you typed.

**Text Transform** is in the **Typography** group in **Inspect**.

## When to use it

- Show a small label in capital letters.
- Capitalize each word of a heading.
- Keep one block lowercase for a casual style.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Text Transform**.
3. Choose a transform from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**None**, **Capitalize** (first letter of each word), **Uppercase**, **Lowercase**, **Full Width**, or **Full Size Kana**. The last two are for East Asian text. The default when you add the style is **None**.

### Good to know

- Your words stay as typed in the builder. Only the display changes, so you can switch the style off later without retyping.
- Pair **Uppercase** with a little **[Letter Spacing](/docs/website/styles/letter-spacing)**. Capitals read better with air between them.
- Do not uppercase long text. A full sentence in capitals is harder to read.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
text-transform: uppercase;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Letter Spacing](/docs/website/styles/letter-spacing)
- [Font Weight](/docs/website/styles/font-weight)
- [Font Size](/docs/website/styles/font-size)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`text-transform` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/text-transform)
