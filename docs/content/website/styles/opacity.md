---
description: "What Opacity does on a page block, when to use it, its values, and the CSS it writes."
---

# Opacity

**Opacity** sets how see-through the whole block is, including its text and everything inside it.

**Opacity** is in the **Effects** group in **Inspect**.

## When to use it

- Dim a block that is not active.
- Fade a block in as part of an entrance effect.
- Make a decorative picture subtle.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Opacity**.
3. Type a percentage, or pick a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A percentage from `0` to `100`. `100` is solid. `0` is invisible, and the block still takes up space. The default when you add the style is `100`.

### Good to know

- To make only the background see-through, use **[Background Color Opacity](/docs/website/styles/background-color-opacity)**. Opacity changes the text too.
- A block at `0` is still there and still clickable. To remove it, use **[Hide](/docs/website/styles/hide)**, or set **[Pointer Events](/docs/website/styles/pointer-events)** to **None**.
- To fade in on hover or on scroll, set a lower opacity on the base, a higher one on the state, and add a **[Transition](/docs/website/styles/transition)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
opacity: 0.80;
```

A percentage is written as a number from 0 to 1 with two decimal places.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Color Opacity](/docs/website/styles/background-color-opacity)
- [Transition](/docs/website/styles/transition)
- [Hide](/docs/website/styles/hide)
- [Filter](/docs/website/styles/filter)
- [Hover effects](/docs/website/guides/hover-effects)
- [Animations](/docs/website/guides/animations)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`opacity` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/opacity)
