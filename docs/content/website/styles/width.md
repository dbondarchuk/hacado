---
description: "What Width does on a page block, when to use it, its values, and the CSS it writes."
---

# Width

**Width** sets how wide the block is.

**Width** is in the **Layout** group in **Inspect**.

## When to use it

- Make a card a fixed width, such as `20rem`.
- Make a button as wide as its container with `100%`.
- Set a section to the full window width with `100vw`.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Width**.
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

- Prefer **%** or **Max Width** to a fixed pixel width. A fixed width can be wider than a phone screen.
- Combine a width of `100%` with a **[Max Width](/docs/website/styles/max-width)** to get a block that fills a phone but stops growing on a large screen.
- Padding and borders are added to a block's width in some cases. If a `100%` block sticks out, check **[Padding](/docs/website/styles/padding)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
width: 100%;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Max Width](/docs/website/styles/max-width)
- [Min Width](/docs/website/styles/min-width)
- [Height](/docs/website/styles/height)
- [Padding](/docs/website/styles/padding)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`width` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/width)
