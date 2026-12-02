---
description: "What Text Overflow does on a page block, when to use it, its values, and the CSS it writes."
---

# Text Overflow

**Text Overflow** sets what happens when a line of text does not fit its box and would run past it.

**Text Overflow** is in the **Typography** group in **Inspect**.

## When to use it

- Cut off a long service name with `…` so cards stay the same height.
- Keep a heading on one line in a narrow space.
- Show a short preview of a long description.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Text Overflow**.
3. Choose **Clip** or **Ellipsis**.
4. Set **[White Space](/docs/website/styles/white-space)** to **No Wrap** so the text stays on one line.
5. Set **[Overflow](/docs/website/styles/overflow)** to **Hidden** and give the block a width or a **[Max Width](/docs/website/styles/max-width)**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Clip** cuts the text at the edge of the box. **Ellipsis** ends the visible text with `…`. The default when you add the style is **Clip**.

### Good to know

- **Ellipsis** only works when all three parts are in place: **No Wrap**, **Hidden**, and a limited width. If you set only this style, nothing seems to happen.
- It works on one line. To cut a paragraph after a few lines, you need Custom CSS.
- Clipped text is still in the page. A visitor who selects it can still copy all of it.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
text-overflow: ellipsis;
white-space: nowrap;
overflow: hidden;
```

The last two lines come from **White Space** and **Overflow**, set on the same block.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [White Space](/docs/website/styles/white-space)
- [Overflow](/docs/website/styles/overflow)
- [Max Width](/docs/website/styles/max-width)
- [Word Break](/docs/website/styles/word-break)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`text-overflow` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/text-overflow)
