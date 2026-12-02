---
description: "What Align Items does on a page block, when to use it, its values, and the CSS it writes."
---

# Align Items

**Align Items** sets how the children of a flex or grid block line up across the main direction.

**Align Items** is in the **Layout** group in **Inspect**.

## When to use it

- Center an icon vertically with its text in a row.
- Make all cards in a row the same height (**Stretch**).
- Align all children to the bottom.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Align Items**.
3. Set **[Display](/docs/website/styles/display)** to **Flex** or **Grid** on the same block.
4. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Flex Start**, **Flex End**, **Center**, **Baseline**, or **Stretch**. The default when you add the style is **Stretch**.

- **Flex Start** aligns children at the start of the cross axis.
- **Flex End** aligns them at the end.
- **Center** centers them.
- **Baseline** lines up the first line of text in each child.
- **Stretch** makes children as tall as the tallest one in a row.

### Good to know

- In a **Row**, this moves things up and down. In a **Column**, it moves them sideways.
- A child with a fixed **Height** does not stretch.
- To override it for one child, use **[Align Self](/docs/website/styles/align-self)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
display: flex;
align-items: center;
```

The first line comes from **Display**.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Justify Content](/docs/website/styles/justify-content)
- [Align Self](/docs/website/styles/align-self)
- [Align Content](/docs/website/styles/align-content)
- [Flex Direction](/docs/website/styles/flex-direction)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`align-items` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/align-items)
