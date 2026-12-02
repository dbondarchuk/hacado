---
description: "What Cursor does on a page block, when to use it, its values, and the CSS it writes."
---

# Cursor

**Cursor** sets the mouse pointer shown while a visitor points at the block.

**Cursor** is in the **Effects** group in **Inspect**.

## When to use it

- Show a hand over something that can be clicked.
- Show a not-allowed sign over a disabled button.
- Show a grab hand over something that can be dragged.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Cursor**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto**, **Default**, **Pointer**, **Text**, **Wait**, **Move**, **Not Allowed**, **Help**, **Crosshair**, **Grab**, or **Grabbing**. The default when you add the style is **Auto**.

**Pointer** is the hand. **Text** is the text bar. **Wait** is the busy sign. **Not Allowed** is the blocked circle.

### Good to know

- Buttons and links already show **Pointer**. Add it to a clickable card or an icon that is not a link.
- Do not use a pointer where nothing happens. It makes visitors click a thing that does nothing.
- A phone has no pointer, so this only affects people on a computer.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
cursor: pointer;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Pointer Events](/docs/website/styles/pointer-events)
- [User Select](/docs/website/styles/user-select)
- [Text Decoration](/docs/website/styles/text-decoration)
- [Hover effects](/docs/website/guides/hover-effects)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`cursor` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/cursor)
