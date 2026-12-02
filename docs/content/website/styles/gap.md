---
description: "What Gap does on a page block, when to use it, its values, and the CSS it writes."
---

# Gap

**Gap** sets the space between the children of a flex or grid block.

**Gap** is in the **Spacing** group in **Inspect**.

## When to use it

- Space out the cards in a row or a grid with one setting.
- Space a stack of heading, text, and button evenly.
- Replace many small margins with one gap on the parent.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Spacing** group and click **+** to add **Gap**.
3. Select the parent block, the one that holds the items.
4. Make sure **[Display](/docs/website/styles/display)** is **Flex** or **Grid**.
5. Type a number and pick a unit.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

One value: a number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. The same gap is used between rows and between columns. The default when you add the style is `0.5rem`.

### Good to know

- A gap only appears between items, never at the outside edges. That is why it is better than a margin on each child.
- It works when items wrap, in both directions.
- A gap does nothing on a plain block. If nothing changes, check **Display**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
gap: 1.5rem;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Display](/docs/website/styles/display)
- [Flex Wrap](/docs/website/styles/flex-wrap)
- [Padding](/docs/website/styles/padding)
- [Margin](/docs/website/styles/margin)
- [Polished design](/docs/website/guides/polished-design)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`gap` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/gap)
