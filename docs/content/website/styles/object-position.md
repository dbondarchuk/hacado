---
description: "What Object Position does on a page block, when to use it, its values, and the CSS it writes."
---

# Object Position

**Object Position** sets which part of a picture stays visible when **Object Fit** crops it.

**Object Position** is in the **Layout** group in **Inspect**.

## When to use it

- Keep a person's face in the frame when a portrait is cropped to a wide box.
- Show the bottom of a photo instead of the middle.
- Frame a product shot.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Object Position**.
3. Select an **Image** block that is cropped by **[Object Fit](/docs/website/styles/object-fit)**.
4. Set the horizontal and vertical position, from `0` to `100`.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Two percentages, **X** and **Y**. `0` is the left or top edge and `100` is the right or bottom. `50` and `50` is the center. The default when you add the style is `50%` and `50%`.

### Good to know

- Nothing changes when the picture is not cropped. Use **Cover** or **None** for **Object Fit**.
- For a portrait cropped into a wide box, a smaller **Y** such as `20` keeps the head and shoulders.
- Check the result at phone width. A wide crop and a narrow crop need different positions, so add a breakpoint variant.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
object-position: 50% 20%;
```

## Works on

**[Image](/docs/website/blocks/image)** only.

## Related

- [Object Fit](/docs/website/styles/object-fit)
- [Aspect Ratio](/docs/website/styles/aspect-ratio)
- [Background Position](/docs/website/styles/background-position)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`object-position` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/object-position)
