---
description: "What White Space does on a page block, when to use it, its values, and the CSS it writes."
---

# White Space

**White Space** sets whether text wraps onto the next line, and whether the spaces and line breaks you type are kept.

**White Space** is in the **Typography** group in **Inspect**.

## When to use it

- Keep a button label or a price on one line.
- Keep line breaks in an address or a poem.
- Make text wrap as normal again after a parent stopped it.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **White Space**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

- **Normal**: wrap as needed, merge extra spaces. The default when you add the style.
- **No Wrap**: never wrap. The text stays on one line, even if it overflows.
- **Pre**: keep spaces and line breaks exactly as typed. No wrapping.
- **Pre Wrap**: keep spaces and line breaks, and wrap when needed.
- **Pre Line**: keep line breaks, merge spaces, and wrap when needed.
- **Break Spaces**: like **Pre Wrap**, but trailing spaces take up room and can wrap.

### Good to know

- **No Wrap** can push text past the edge of the screen on a phone. Use it for short text, and test on a narrow window.
- To show **Text Overflow** with `…`, you need **No Wrap** here.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
white-space: nowrap;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Text Overflow](/docs/website/styles/text-overflow)
- [Word Break](/docs/website/styles/word-break)
- [Overflow Wrap](/docs/website/styles/overflow-wrap)
- [Overflow](/docs/website/styles/overflow)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`white-space` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/white-space)
