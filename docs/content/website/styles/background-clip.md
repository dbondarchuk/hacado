---
description: "What Background Clip does on a page block, when to use it, its values, and the CSS it writes."
---

# Background Clip

**Background Clip** sets how far the background paints: to the border, to the padding, to the content, or only inside the letters.

**Background Clip** is in the **Background** group in **Inspect**.

## When to use it

- Fill the letters of a heading with a gradient (**Text**).
- Stop a background from running underneath a border.
- Paint the background only inside the padding.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Background** group and click **+** to add **Background Clip**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Border Box**, **Padding Box**, **Content Box**, **Text**, **Initial**, or **Inherit**. The default when you add the style is **Border Box**.

- **Border Box** paints under the border.
- **Padding Box** paints up to the border.
- **Content Box** paints only behind the content.
- **Text** paints the background only where there are letters.

### Good to know

- For gradient text: add a **[Background Image](/docs/website/styles/background-image)** gradient, set **Background Clip** to **Text**, and set **[Text Color](/docs/website/styles/color)** to **Transparent** so the background shows through the letters.
- A **Text** clip does nothing if the text color is solid, because the color covers the background.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
background-clip: text;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Image](/docs/website/styles/background-image)
- [Text Color](/docs/website/styles/color)
- [Border Width](/docs/website/styles/border-width)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`background-clip` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/background-clip)
