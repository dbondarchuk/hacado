---
description: "What Pointer Events does on a page block, when to use it, its values, and the CSS it writes."
---

# Pointer Events

**Pointer Events** sets whether the block responds to the mouse and to touch.

**Pointer Events** is in the **Effects** group in **Inspect**.

## When to use it

- Let clicks pass through a decorative layer on top of a button.
- Make a faded-out block unclickable.
- Disable a block while something else is on.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Pointer Events**.
3. Choose **Auto** or **None**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto** responds as normal. **None** ignores the pointer, so clicks go to whatever is behind the block. The default when you add the style is **Auto**.

### Good to know

- A block with **None** can't be hovered either, so its **Hover** variants never apply.
- It only affects the pointer. A keyboard visitor can still focus a link or a button with **None**.
- Pair it with **[Opacity](/docs/website/styles/opacity)** `0` for a block that is invisible and not in the way.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
pointer-events: none;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Cursor](/docs/website/styles/cursor)
- [Opacity](/docs/website/styles/opacity)
- [Z-Index](/docs/website/styles/z-index)
- [Hide](/docs/website/styles/hide)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`pointer-events` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/pointer-events)
