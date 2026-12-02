---
description: "What Vertical Align does on a page block, when to use it, its values, and the CSS it writes."
---

# Vertical Align

**Vertical Align** sets how an inline block sits against the line of text next to it.

**Vertical Align** is in the **Layout** group in **Inspect**.

## When to use it

- Line up an icon with the middle of a word.
- Make a small `TM` or footnote number sit above the line (**Superscript**).
- Align an inline image to the top of the line.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Vertical Align**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Baseline**, **Subscript**, **Superscript**, **Text Top**, **Text Bottom**, **Middle**, **Top**, or **Bottom**. The default when you add the style is **Baseline**.

### Good to know

- It only applies to inline content, such as an **Icon** or **Inline text** inside a heading or a button. It does not center a block inside a taller box. For that, use a flex container with **[Align Items](/docs/website/styles/align-items)**.
- To line up an icon with a button label, put them in a flex row and set **Align Items** to **Center**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
vertical-align: middle;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Align Items](/docs/website/styles/align-items)
- [Line Height](/docs/website/styles/line-height)
- [Font Size](/docs/website/styles/font-size)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`vertical-align` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/vertical-align)
