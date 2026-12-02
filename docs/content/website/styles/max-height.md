---
description: "What Max Height does on a page block, when to use it, its values, and the CSS it writes."
---

# Max Height

**Max Height** sets the tallest a block is allowed to get.

**Max Height** is in the **Layout** group in **Inspect**.

## When to use it

- Limit a long panel and let it scroll.
- Keep an image from becoming taller than the screen.
- Cap a text preview.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Max Height**.
3. Type a number and pick a unit, or pick a keyword.
4. Set **[Overflow](/docs/website/styles/overflow)** to **Auto** or **Hidden** to say what happens to the part that does not fit.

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

- Without **Overflow** set, text that does not fit sticks out of the bottom of the box.
- A scrolling box inside a page can trap scrolling on a phone. Use it sparingly.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
max-height: 20rem;
overflow: auto;
```

The second line comes from **Overflow**.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Height](/docs/website/styles/height)
- [Min Height](/docs/website/styles/min-height)
- [Overflow](/docs/website/styles/overflow)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`max-height` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/max-height)
