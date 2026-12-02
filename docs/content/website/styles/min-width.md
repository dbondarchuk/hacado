---
description: "What Min Width does on a page block, when to use it, its values, and the CSS it writes."
---

# Min Width

**Min Width** sets the narrowest a block is allowed to get.

**Min Width** is in the **Layout** group in **Inspect**.

## When to use it

- Keep a button from getting narrower than its label.
- Stop a card from shrinking too far in a flex row.
- Make cards at least `15rem` wide in a wrapping row.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Min Width**.
3. Type a number and pick a unit, or pick a keyword.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. Or one of the keywords: **Auto**, **Inherit**, **Initial**, **Unset**, **Revert**, **Max Content**, **Min Content**, **Fit Content**, **Fill**, or **Content**.

- **%** is a share of the block that contains this one.
- **vw** and **vh** are a share of the window width and height. `50vh` is half the window height.
- **Fit Content** is as wide (or tall) as the content, up to the space available.
- **Max Content** is as wide as the content would be if it never wrapped.
- **Min Content** is as narrow as the content can get without overflowing.

The default when you add the style is `0px`.

### Good to know

- A minimum overrides **Width** and **Max Width**. If the block will not shrink, look here.
- A large minimum can make a block wider than a phone. Use it with a small number or with **%**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
min-width: 15rem;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Width](/docs/website/styles/width)
- [Max Width](/docs/website/styles/max-width)
- [Flex Shrink](/docs/website/styles/flex-shrink)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`min-width` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/min-width)
