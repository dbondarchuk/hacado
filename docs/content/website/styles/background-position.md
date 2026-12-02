---
description: "What Background Position does on a page block, when to use it, its values, and the CSS it writes."
---

# Background Position

**Background Position** sets where the background image sits inside the block.

**Background Position** is in the **Background** group in **Inspect**.

## When to use it

- Keep a person's face in view when a photo is cropped.
- Pin a decoration to a corner.
- Choose the focal point of a hero image.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Background** group and click **+** to add **Background Position**.
3. Set a **[Background Image](/docs/website/styles/background-image)**.
4. Choose a **Predefined** position, or switch the **Mode** to **Custom** and set **X Position** and **Y Position**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Predefined: **Center**, **Top**, **Bottom**, **Left**, **Right**, **Top Left**, **Top Right**, **Bottom Left**, **Bottom Right**, **Initial**, or **Inherit**. The default when you add the style is **Center**.

**Custom** takes an **X Position** and a **Y Position**.

### Good to know

- It only matters when the image is bigger than the block, for example with **Cover**.
- A portrait photo in a wide hero is cropped heavily. A position of **Top** keeps heads in view.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
background-position: top;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Image](/docs/website/styles/background-image)
- [Background Size](/docs/website/styles/background-size)
- [Object Position](/docs/website/styles/object-position)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`background-position` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/background-position)
