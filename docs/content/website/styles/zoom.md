---
description: "What Zoom does on a page block, when to use it, its values, and the CSS it writes."
---

# Zoom

**Zoom** scales the block with the CSS zoom property.

**Zoom** is in the **Effects** group in **Inspect**.

## When to use it

- Enlarge a small block, including its layout space.
- Shrink a block to fit.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Zoom**.
3. Type a percentage, or pick `0`, `50`, `75`, `100`, `150`, `200`, `250`, or `300` from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A percentage, from `0` up. The default when you add the style is `100`.

### Good to know

- For most effects, use **[Transform](/docs/website/styles/transform)** with a scale. It does not affect the layout, it animates smoothly, and it works in every browser.
- Zoom changes how much room the block takes. The blocks around it move to make space.
- Check the result in the canvas and in **Preview** before you keep it, and test it in a few browsers.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
zoom: 1.50;
```

The percentage is written as a number, so `150` becomes `1.50`. `100` writes nothing, because it is the normal size.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Transform](/docs/website/styles/transform)
- [Font Size](/docs/website/styles/font-size)
- [Width](/docs/website/styles/width)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`zoom` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/zoom)
