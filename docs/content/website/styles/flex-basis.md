---
description: "What Flex Basis does on a page block, when to use it, its values, and the CSS it writes."
---

# Flex Basis

**Flex Basis** sets the starting size of a flex child, before it grows or shrinks to share the free space.

**Flex Basis** is in the **Effects** group in **Inspect**.

## When to use it

- Make three cards each start at a third of the row.
- Set the width a wrapped item should have before it wraps.
- Share a row evenly by giving each child a basis of `0%` and a **Flex Grow** of `1`.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Flex Basis**.
3. Select the child block of a flex block.
4. Type a percentage.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A percentage of the flex block. The default when you add the style is `100`. It is written with a percent sign.

### Good to know

- With **[Flex Wrap](/docs/website/styles/flex-wrap)** on **Wrap**, a basis of about `30%` fits three on a line and wraps the rest.
- A basis wins over **Width** inside a flex row.
- Add **[Gap](/docs/website/styles/gap)** to the parent and it is taken out of the space for you.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
flex-basis: 30%;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Flex Grow](/docs/website/styles/flex-grow)
- [Flex Shrink](/docs/website/styles/flex-shrink)
- [Flex Wrap](/docs/website/styles/flex-wrap)
- [Width](/docs/website/styles/width)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`flex-basis` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/flex-basis)
