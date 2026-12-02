---
description: "What Object Fit does on a page block, when to use it, its values, and the CSS it writes."
---

# Object Fit

**Object Fit** sets how a picture fills its box when the box and the picture have different shapes.

**Object Fit** is in the **Layout** group in **Inspect**.

## When to use it

- Fill a card with a photo without squeezing it (**Cover**).
- Show a whole logo without cutting it off (**Contain**).
- Keep photos of different shapes the same size in a row.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Object Fit**.
3. Select an **Image** block.
4. Give it a size, for example a **[Width](/docs/website/styles/width)** and a **[Height](/docs/website/styles/height)**, or an **[Aspect Ratio](/docs/website/styles/aspect-ratio)**.
5. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Fill**, **Contain**, **Cover**, **None**, or **Scale Down**. The default when you add the style is **Cover**.

- **Fill** stretches the picture to the box, which can distort it.
- **Contain** shows the whole picture and leaves empty bars if the shapes differ.
- **Cover** fills the whole box and crops what does not fit.
- **None** shows the picture at its own size, and crops the rest.
- **Scale Down** is **None** or **Contain**, whichever is smaller.

### Good to know

- **Cover** with an **Aspect Ratio** is the easiest way to get a neat grid of photos.
- Cropping removes parts of the picture. Use **[Object Position](/docs/website/styles/object-position)** to choose which part stays.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
object-fit: cover;
```

## Works on

**[Image](/docs/website/blocks/image)** only.

## Related

- [Object Position](/docs/website/styles/object-position)
- [Aspect Ratio](/docs/website/styles/aspect-ratio)
- [Width](/docs/website/styles/width)
- [Height](/docs/website/styles/height)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`object-fit` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/object-fit)
