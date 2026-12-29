---
description: "What Fill does on a page block, when to use it, its values, and the CSS it writes."
---

# Fill

**Fill** sets the color of an icon or of each filled star in **Rating Stars**.

**Fill** is in the **Layout** group in **Inspect**.

## When to use it

- Color an icon with your **Primary** brand color.
- Make an icon follow the color of the text next to it.
- Change an icon's color on hover.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Fill**.
3. Select an **Icon** or **Rating Stars** block.
4. Click the color swatch and pick a color.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A color: one of your brand colors, **Transparent**, **Current color**, or a custom color. The default when you add the style is **Current color**, which uses the **[Text Color](/docs/website/styles/color)** of the block around it.

### Good to know

- Leave **Current color** on and the icon follows the text color around it. That keeps icons in buttons consistent without any extra work.
- To recolor an icon on hover, add a variant of this style with the **Hover** state.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
fill: hsl(220 90% 56%);
```

## Works on

**[Icon](/docs/website/blocks/icon)** and **[Rating Stars](/docs/website/blocks/rating-stars)** only.

## Related

- [Icon](/docs/website/blocks/icon)
- [Rating Stars](/docs/website/blocks/rating-stars)
- [Text Color](/docs/website/styles/color)
- [Background Color](/docs/website/styles/background-color)
- [Opacity](/docs/website/styles/opacity)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`fill` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/fill)
