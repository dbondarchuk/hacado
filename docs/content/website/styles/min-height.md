---
description: "What Min Height does on a page block, when to use it, its values, and the CSS it writes."
---

# Min Height

**Min Height** sets the shortest a block is allowed to be. The block can still grow taller to fit its content.

**Min Height** is in the **Layout** group in **Inspect**.

## When to use it

- Make a hero at least a screen tall with `100vh`, and still grow if the text is long.
- Keep empty cards the same height.
- Give a section some presence before its content loads.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Min Height**.
3. Type a number and pick a unit, or pick a keyword.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. Or one of the keywords: **Auto**, **Inherit**, **Initial**, **Unset**, **Revert**, **Max Content**, **Min Content**, **Fit Content**, **Fill**, or **Content**.

- **%** is a share of the block that contains this one.
- **vw** and **vh** are a share of the window width and height. `50vh` is half the window height.
- **Fit Content** is as wide (or tall) as the content, up to the space available.
- **Max Content** is as wide as the content would be if it never wrapped.
- **Min Content** is as narrow as the content can get without overflowing.

The default when you add the style is `0px`.

### Good to know

- Use this instead of **Height** whenever the content might grow, such as on small phones or in longer translations.
- To center content vertically in a tall block, add **Display** **Flex**, set **Flex Direction** to **Column**, and set **Justify Content** to **Center**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
min-height: 100vh;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Height](/docs/website/styles/height)
- [Max Height](/docs/website/styles/max-height)
- [Justify Content](/docs/website/styles/justify-content)
- [Padding](/docs/website/styles/padding)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`min-height` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/min-height)
