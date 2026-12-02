---
description: "What Margin does on a page block, when to use it, its values, and the CSS it writes."
---

# Margin

**Margin** sets the space outside the block, between it and its neighbors.

**Margin** is in the **Spacing** group in **Inspect**.

## When to use it

- Push a section away from the one above it.
- Center a block that has a **Max Width** by using automatic left and right margins.
- Add space under a heading.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Spacing** group and click **+** to add **Margin**.
3. Type a number and pick a unit for each side you need, or choose **Auto**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Four sides: **Top**, **Right**, **Bottom**, and **Left**. Each is a number with a unit: **px**, **rem**, **%**, **vh**, or **vw**, or **Auto**. The default when you add the style is **Auto** on all four sides.

Only the sides you set are written to the CSS.

### Good to know

- To center a block sideways, give it a **[Width](/docs/website/styles/width)** or **[Max Width](/docs/website/styles/max-width)** and set **Left** and **Right** to **Auto**.
- Prefer **[Gap](/docs/website/styles/gap)** on the parent for the space between siblings. A margin on each child is easy to get uneven.
- Vertical margins between two blocks can merge into one. The gap is the larger of the two, not their sum.
- A margin sits outside the background. If you want the color to extend, use **[Padding](/docs/website/styles/padding)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
margin-top: 2rem;
margin-left: auto;
margin-right: auto;
```

Each side you set is its own line.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Padding](/docs/website/styles/padding)
- [Gap](/docs/website/styles/gap)
- [Max Width](/docs/website/styles/max-width)
- [Width](/docs/website/styles/width)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`margin` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/margin)
