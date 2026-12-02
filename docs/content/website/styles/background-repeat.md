---
description: "What Background Repeat does on a page block, when to use it, its values, and the CSS it writes."
---

# Background Repeat

**Background Repeat** sets whether the background image tiles to fill the block.

**Background Repeat** is in the **Background** group in **Inspect**.

## When to use it

- Show a photo once, not tiled.
- Tile a small pattern across a section.
- Repeat a stripe only sideways.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Background** group and click **+** to add **Background Repeat**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Repeat**, **No Repeat**, **Repeat X**, **Repeat Y**, **Space**, **Round**, **Initial**, or **Inherit**. The default when you add the style is **Repeat**.

- **Repeat** tiles in both directions.
- **No Repeat** shows the image once.
- **Repeat X** and **Repeat Y** tile in one direction.
- **Space** and **Round** tile and adjust the gaps or the tile size so none is cut off.

### Good to know

- A photo that is smaller than the block will tile with **Repeat**. Use **No Repeat**, or set **[Background Size](/docs/website/styles/background-size)** to **Cover**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
background-repeat: no-repeat;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Background Image](/docs/website/styles/background-image)
- [Background Size](/docs/website/styles/background-size)
- [Background Position](/docs/website/styles/background-position)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`background-repeat` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/background-repeat)
