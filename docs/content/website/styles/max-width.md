---
description: "What Max Width does on a page block, when to use it, its values, and the CSS it writes."
---

# Max Width

**Max Width** sets the widest a block is allowed to get. The block can still be narrower.

**Max Width** is in the **Layout** group in **Inspect**.

## When to use it

- Keep a paragraph to a comfortable line length, about `40rem` to `45rem`.
- Stop a section from stretching across a very wide monitor.
- Limit an image to its natural size with `100%`.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Max Width**.
3. Type a number and pick a unit, or pick a keyword.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. Or one of the keywords: **Auto**, **Inherit**, **Initial**, **Unset**, **Revert**, **Max Content**, **Min Content**, **Fit Content**, **Fill**, or **Content**.

- **%** is a share of the block that contains this one.
- **vw** and **vh** are a share of the window width and height. `50vh` is half the window height.
- **Fit Content** is as wide (or tall) as the content, up to the space available.
- **Max Content** is as wide as the content would be if it never wrapped.
- **Min Content** is as narrow as the content can get without overflowing.

The default when you add the style is `100%`.

### Good to know

- Long lines are tiring to read. Setting the paragraph block to about `40rem` makes a page feel more professional.
- To center a block that has a max width, give it automatic left and right **[Margin](/docs/website/styles/margin)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
max-width: 40rem;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Width](/docs/website/styles/width)
- [Min Width](/docs/website/styles/min-width)
- [Margin](/docs/website/styles/margin)
- [Text Alignment](/docs/website/styles/text-align)
- [Polished design](/docs/website/guides/polished-design)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`max-width` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/max-width)
