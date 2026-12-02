---
description: "What Order does on a page block, when to use it, its values, and the CSS it writes."
---

# Order

**Order** sets the position of this block among its flex or grid siblings, without moving it in the document structure.

**Order** is in the **Layout** group in **Inspect**.

## When to use it

- Show the image above the text on a phone, and beside it on a computer.
- Move a call to action to the front at one screen size.
- Flip two columns on large screens.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Order**.
3. Select the child block.
4. Type a whole number. Blocks are shown from the lowest number to the highest.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A whole number. Lower comes first. Blocks with the same number stay in document order. The default when you add the style is `0`.

### Good to know

- Give the block you want first a negative number such as `-1`. You do not have to number all the others.
- The visual order changes, but keyboard order and screen readers still follow the document order. Use it for layout, not to rewrite the reading order.
- Pair it with a breakpoint variant for a different order on phones and computers.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
order: -1;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Flex Direction](/docs/website/styles/flex-direction)
- [Align Self](/docs/website/styles/align-self)
- [Grid Column Start](/docs/website/styles/grid-column-start)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`order` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/order)
