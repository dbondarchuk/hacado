---
description: "What Inset does on a page block, when to use it, its values, and the CSS it writes."
---

# Inset

**Inset** sets the distance of a positioned block from the top, right, bottom, and left of the box it is placed against.

**Inset** is in the **Layout** group in **Inspect**.

## When to use it

- Pin a sticky header to the top.
- Place a badge `0.5rem` from the corner of a card.
- Stretch an overlay across its parent by setting all four sides to `0`.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Inset**.
3. Set **[Position](/docs/website/styles/position)** to something other than **Static**.
4. Type a number and pick a unit for each side you need.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Four sides: **Top**, **Right**, **Bottom**, and **Left**. Each is a number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. The default when you add the style is `0px` on all four sides.

### Good to know

- **Inset** only works with **Relative**, **Absolute**, **Fixed**, or **Sticky**. With **Static** nothing moves.
- Setting both **Left** and **Right** to `0` on an **Absolute** block stretches it across the parent. The same goes for **Top** and **Bottom**.
- Using only the sides you need keeps the block easy to adjust.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
top: 0px;
right: 0px;
bottom: 0px;
left: 0px;
```

Each side you set is written as its own line. The example shows all four set to `0`.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Position](/docs/website/styles/position)
- [Z-Index](/docs/website/styles/z-index)
- [Margin](/docs/website/styles/margin)
- [Overflow](/docs/website/styles/overflow)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`inset` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/inset)
