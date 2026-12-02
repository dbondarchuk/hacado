---
description: "What Aspect Ratio does on a page block, when to use it, its values, and the CSS it writes."
---

# Aspect Ratio

**Aspect Ratio** sets the shape of the box, such as a square or a wide frame, so its height follows its width.

**Aspect Ratio** is in the **Layout** group in **Inspect**.

## When to use it

- Keep a video or a map frame at 16 / 9 at every size.
- Make profile photos square.
- Reserve the right space for an image so the page does not jump when it loads.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Aspect Ratio**.
3. Choose **Custom** from the list.
4. Type the width part in the first box and the height part in the second, for example `16` and `9`.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Initial**, **Inherit**, **Unset**, or **Custom**. With **Custom**, two whole numbers from `1` to `100`: the first is the width part and the second is the height part. `16 / 9` is a wide frame, `1 / 1` is a square, and `4 / 5` is a portrait. The default when you add the style is a custom `1 / 1`.

### Good to know

- Set only the width. The height is worked out from the ratio. If you also set a **Height**, the ratio can be ignored.
- For an image, pair a ratio with **[Object Fit](/docs/website/styles/object-fit)** **Cover**, so the picture fills the frame without stretching.
- The ratio is the shape, not a size. Combine it with a **Width** or a **Max Width**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
aspect-ratio: 16 / 9;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Width](/docs/website/styles/width)
- [Height](/docs/website/styles/height)
- [Object Fit](/docs/website/styles/object-fit)
- [Object Position](/docs/website/styles/object-position)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`aspect-ratio` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/aspect-ratio)
