---
description: "What User Select does on a page block, when to use it, its values, and the CSS it writes."
---

# User Select

**User Select** sets whether a visitor can select the block's text with the pointer.

**User Select** is in the **Effects** group in **Inspect**.

## When to use it

- Stop a button label from being selected when it is clicked twice.
- Let a visitor select a whole coupon code with one click (**All**).
- Keep a decorative heading from being highlighted.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **User Select**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto**, **None**, **Text**, or **All**. The default when you add the style is **Auto**.

- **None** cannot be selected.
- **Text** can be selected as normal.
- **All** selects the whole block with a single click.

### Good to know

- Do not use **None** on content people may want to copy, such as a phone number or an address.
- It does not protect your content. Anyone can still view the page source.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
user-select: none;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Cursor](/docs/website/styles/cursor)
- [Pointer Events](/docs/website/styles/pointer-events)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`user-select` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/user-select)
