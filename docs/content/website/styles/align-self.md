---
description: "What Align Self does on a page block, when to use it, its values, and the CSS it writes."
---

# Align Self

**Align Self** sets how one block lines up across the main direction of its flex or grid parent. It overrides **Align Items** for this block.

**Align Self** is in the **Layout** group in **Inspect**.

## When to use it

- Push one button to the bottom of a card while the others stay at the top.
- Center one item in a row of top-aligned ones.
- Make one item as tall as the row.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Align Self**.
3. Select the child block, not the parent.
4. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto**, **Flex Start**, **Flex End**, **Center**, **Baseline**, or **Stretch**. **Auto** follows the parent's **Align Items**. The default when you add the style is **Auto**.

### Good to know

- To pin a button to the bottom of a card whose height is set by its neighbors, make the card a flex **Column** and give the button **Flex End** here.
- The parent has to be flex or grid, or this does nothing.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
align-self: flex-end;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Align Items](/docs/website/styles/align-items)
- [Justify Self](/docs/website/styles/justify-self)
- [Order](/docs/website/styles/order)
- [Margin](/docs/website/styles/margin)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`align-self` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/align-self)
