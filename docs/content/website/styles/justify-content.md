---
description: "What Justify Content does on a page block, when to use it, its values, and the CSS it writes."
---

# Justify Content

**Justify Content** sets how the children of a flex or grid block are packed along the main direction.

**Justify Content** is in the **Layout** group in **Inspect**.

## When to use it

- Center a row of buttons.
- Push a logo to the left and a menu to the right (**Space Between**).
- Center a column of content inside a tall section.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Justify Content**.
3. Set **[Display](/docs/website/styles/display)** to **Flex** or **Grid** on the same block.
4. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Flex Start**, **Flex End**, **Center**, **Space Between**, **Space Around**, or **Space Evenly**. The default when you add the style is **Flex Start**.

- **Flex Start** packs children at the start.
- **Flex End** packs them at the end.
- **Center** centers them.
- **Space Between** puts the first at the start, the last at the end, and shares the space between them.
- **Space Around** gives each child equal space on both sides.
- **Space Evenly** makes all the gaps equal, including the ends.

### Good to know

- The direction depends on **[Flex Direction](/docs/website/styles/flex-direction)**. In a **Row** it moves items sideways. In a **Column** it moves them up and down.
- Nothing moves when the children already fill the whole line. Give the children a width first.
- To center something both ways, use **Center** here and **Center** for **[Align Items](/docs/website/styles/align-items)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
display: flex;
justify-content: space-between;
```

The first line comes from **Display**.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Align Items](/docs/website/styles/align-items)
- [Flex Direction](/docs/website/styles/flex-direction)
- [Gap](/docs/website/styles/gap)
- [Justify Items](/docs/website/styles/justify-items)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`justify-content` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/justify-content)
