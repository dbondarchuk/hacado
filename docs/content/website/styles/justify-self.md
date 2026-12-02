---
description: "What Justify Self does on a page block, when to use it, its values, and the CSS it writes."
---

# Justify Self

**Justify Self** sets how one block lines up sideways inside its own grid cell. It overrides **Justify Items** from the parent.

**Justify Self** is in the **Layout** group in **Inspect**.

## When to use it

- Center one card in a grid that is otherwise left-aligned.
- Push a single item to the end of its cell.
- Let one item stretch while the others stay narrow.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Justify Self**.
3. Select the child block, not the grid.
4. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Auto**, **Start**, **End**, **Center**, or **Stretch**. **Auto** follows the parent's **Justify Items**. The default when you add the style is **Auto**.

### Good to know

- The parent has to be a grid. In a flex row, use **[Align Self](/docs/website/styles/align-self)** or margin instead.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
justify-self: end;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Justify Items](/docs/website/styles/justify-items)
- [Align Self](/docs/website/styles/align-self)
- [Grid Column Start](/docs/website/styles/grid-column-start)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`justify-self` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/justify-self)
