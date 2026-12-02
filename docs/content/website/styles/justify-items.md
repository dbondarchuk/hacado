---
description: "What Justify Items does on a page block, when to use it, its values, and the CSS it writes."
---

# Justify Items

**Justify Items** sets how each child of a grid block lines up sideways inside its own grid cell.

**Justify Items** is in the **Layout** group in **Inspect**.

## When to use it

- Center every card in its column.
- Pin every item to the start of its cell.
- Keep items from stretching to the full width of the cell.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Justify Items**.
3. Set **[Display](/docs/website/styles/display)** to **Grid** on the same block.
4. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Start**, **End**, **Center**, or **Stretch**. The default when you add the style is **Stretch**.

### Good to know

- It works on grid blocks only. For a flex block, use **[Justify Content](/docs/website/styles/justify-content)**.
- To change one child, use **[Justify Self](/docs/website/styles/justify-self)** on that child.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
justify-items: center;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Justify Self](/docs/website/styles/justify-self)
- [Align Items](/docs/website/styles/align-items)
- [Grid Template Columns](/docs/website/styles/grid-template-columns)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`justify-items` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/justify-items)
