---
description: "What Align Content does on a page block, when to use it, its values, and the CSS it writes."
---

# Align Content

**Align Content** sets how the lines of a wrapping flex block, or the rows of a grid, share the extra space in the block.

**Align Content** is in the **Layout** group in **Inspect**.

## When to use it

- Spread wrapped rows of tags across a tall box.
- Center all wrapped lines vertically.
- Group wrapped lines at the top.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Align Content**.
3. Make sure the block is **Flex** with **[Flex Wrap](/docs/website/styles/flex-wrap)** set to **Wrap**, or a grid.
4. Make the block taller than its content, for example with **[Min Height](/docs/website/styles/min-height)**.
5. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Flex Start**, **Flex End**, **Center**, **Space Between**, **Space Around**, **Space Evenly**, or **Stretch**. The default when you add the style is **Stretch**.

### Good to know

- It has no effect on a single line. For one line, use **[Align Items](/docs/website/styles/align-items)**.
- There must be spare height in the block. A block that is only as tall as its content has no space to share.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
align-content: center;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Align Items](/docs/website/styles/align-items)
- [Justify Content](/docs/website/styles/justify-content)
- [Flex Wrap](/docs/website/styles/flex-wrap)
- [Min Height](/docs/website/styles/min-height)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`align-content` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/align-content)
