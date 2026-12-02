---
description: "What Height does on a page block, when to use it, its values, and the CSS it writes."
---

# Height

**Height** sets how tall the block is.

**Height** is in the **Layout** group in **Inspect**.

## When to use it

- Make a hero section tall, such as `80vh`.
- Set a fixed height for a decorative band.
- Make an image box a set height so the page does not jump while it loads.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Height**.
3. Type a number and pick a unit, or pick a keyword.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. Or one of the keywords: **Auto**, **Inherit**, **Initial**, **Unset**, **Revert**, **Max Content**, **Min Content**, **Fit Content**, **Fill**, or **Content**.

- **%** is a share of the block that contains this one.
- **vw** and **vh** are a share of the window width and height. `50vh` is half the window height.
- **Fit Content** is as wide (or tall) as the content, up to the space available.
- **Max Content** is as wide as the content would be if it never wrapped.
- **Min Content** is as narrow as the content can get without overflowing.

The default when you add the style is `100%`. A percent height only works when the parent block has a height of its own.

### Good to know

- Leave height empty for most blocks. A block grows to fit its content, which is what you want on every screen size.
- A fixed height can cut off text on a phone. Prefer **[Min Height](/docs/website/styles/min-height)**, which lets the block grow.
- `vh` is a share of the window height, so `100vh` fills a screen. On some phones the window height changes as the address bar moves.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
height: 80vh;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Min Height](/docs/website/styles/min-height)
- [Max Height](/docs/website/styles/max-height)
- [Aspect Ratio](/docs/website/styles/aspect-ratio)
- [Overflow](/docs/website/styles/overflow)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`height` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/height)
