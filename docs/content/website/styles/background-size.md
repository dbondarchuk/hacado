---
description: "What Background Size does on a page block, when to use it, its values, and the CSS it writes."
---

# Background Size

**Background Size** sets how large the background image is.

**Background Size** is in the **Background** group in **Inspect**.

## When to use it

- Fill a hero with a photo and crop the edges (**Cover**).
- Show a whole logo or pattern without cropping (**Contain**).
- Keep a small texture at its own size (**Auto**).

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Background** group and click **+** to add **Background Size**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto**, **Cover**, **Contain**, **Initial**, or **Inherit**. The default when you add the style is **Auto**.

- **Auto** shows the image at its own size.
- **Cover** scales it up until it fills the block, cropping what does not fit.
- **Contain** scales it until it all fits, which may leave empty space.

### Good to know

- **Cover** is right for photos. **Contain** is right for logos.
- With **Auto**, a small image repeats to fill the block. Set **[Background Repeat](/docs/website/styles/background-repeat)** to **No Repeat** to stop that.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
background-size: cover;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Image](/docs/website/styles/background-image)
- [Background Position](/docs/website/styles/background-position)
- [Background Repeat](/docs/website/styles/background-repeat)
- [Hover effects](/docs/website/guides/hover-effects)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`background-size` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/background-size)
