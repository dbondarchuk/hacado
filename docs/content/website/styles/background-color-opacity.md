---
description: "What Background Color Opacity does on a page block, when to use it, its values, and the CSS it writes."
---

# Background Color Opacity

**Background Color Opacity** sets how solid the background color is. The text and everything inside the block stay fully solid.

**Background Color Opacity** is in the **Background** group in **Inspect**.

## When to use it

- Lay a dark tint over a photo, so white text is readable.
- Make a frosted panel on top of an image.
- Soften a bright brand color.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Background** group and click **+** to add **Background Color Opacity**.
3. Set a **[Background Color](/docs/website/styles/background-color)** on the block.
4. Type a percentage, or pick `0`, `25`, `50`, `75`, or `100` from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A whole number from `0` to `100`, as a percentage. `100` is fully solid and `0` is fully see-through. The default when you add the style is `100`.

### Good to know

- It only changes the background color. **[Opacity](/docs/website/styles/opacity)** fades the whole block, including its text.
- It does nothing without a **Background Color**.
- For a frosted-glass look, use a semi-transparent color together with **[Backdrop Filter](/docs/website/styles/backdrop-filter)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
--background-color-opacity: 0.50;
```

The value is stored as a variable that **Background Color** reads, so the line is not a color on its own.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Color](/docs/website/styles/background-color)
- [Opacity](/docs/website/styles/opacity)
- [Backdrop Filter](/docs/website/styles/backdrop-filter)
- [Background Image](/docs/website/styles/background-image)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
