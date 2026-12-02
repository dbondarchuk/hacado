---
description: "What Overflow does on a page block, when to use it, its values, and the CSS it writes."
---

# Overflow

**Overflow** sets what happens to content that does not fit inside the block's box.

**Overflow** is in the **Layout** group in **Inspect**.

## When to use it

- Round the corners of an image card and hide the corners of the picture that stick out.
- Let a long panel scroll inside its box.
- Cut off a decorative element that spills past a section.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Overflow**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Visible**, **Hidden**, **Scroll**, **Auto**, or **Clip**. The default when you add the style is **Visible**.

- **Visible** lets the content stick out. Nothing is cut off.
- **Hidden** cuts off whatever does not fit.
- **Scroll** always shows scrollbars.
- **Auto** shows scrollbars only when they are needed.
- **Clip** cuts off like **Hidden** but never scrolls, not even by script.

### Good to know

- To round the corners of a card that holds an image, set **[Border Radius](/docs/website/styles/border-radius)** and **Overflow** **Hidden** together. Without **Hidden**, the picture ignores the rounded corners.
- **Hidden** also cuts off shadows and outlines that extend past the box.
- **Overflow** other than **Visible** can stop a **Sticky** child from sticking.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
overflow: hidden;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Border Radius](/docs/website/styles/border-radius)
- [Max Height](/docs/website/styles/max-height)
- [Text Overflow](/docs/website/styles/text-overflow)
- [Position](/docs/website/styles/position)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`overflow` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/overflow)
