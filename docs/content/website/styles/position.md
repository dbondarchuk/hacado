---
description: "What Position does on a page block, when to use it, its values, and the CSS it writes."
---

# Position

**Position** sets how a block is placed. Most blocks are in the normal flow, and this style takes a block out of it or fixes it in place.

**Position** is in the **Layout** group in **Inspect**.

## When to use it

- Keep a header at the top of the screen as the visitor scrolls (**Sticky**).
- Place a badge over the corner of a card (**Absolute**).
- Pin a button to the bottom of the window (**Fixed**).

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Position**.
3. Choose a value from the list.
4. Set **[Inset](/docs/website/styles/inset)** to say where the block goes.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Static**, **Relative**, **Absolute**, **Fixed**, or **Sticky**. The default when you add the style is **Static**.

- **Static** is the normal flow. **Inset** does nothing.
- **Relative** stays in the flow but can be nudged by **Inset**. It is also the anchor for an **Absolute** block inside it.
- **Absolute** is taken out of the flow and placed against the nearest block that is not **Static**.
- **Fixed** is placed against the window and stays there when the page scrolls.
- **Sticky** scrolls with the page until it reaches the **Inset** edge, then sticks.

### Good to know

- An **Absolute** block is placed against the nearest parent that is **Relative**, **Absolute**, **Fixed**, or **Sticky**. If it flies to the corner of the page, set the card around it to **Relative**.
- A **Sticky** block needs an **Inset** such as `0` for **Top**. Without it, nothing sticks.
- A **Fixed** or **Absolute** block does not take up space, so the blocks around it close the gap. Add **[Padding](/docs/website/styles/padding)** or **[Margin](/docs/website/styles/margin)** if something needs room.
- Several overlapping blocks are ordered by **[Z-Index](/docs/website/styles/z-index)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
position: sticky;
top: 0px;
```

The second line comes from **Inset**.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Inset](/docs/website/styles/inset)
- [Z-Index](/docs/website/styles/z-index)
- [Overflow](/docs/website/styles/overflow)
- [Margin](/docs/website/styles/margin)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`position` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/position)
