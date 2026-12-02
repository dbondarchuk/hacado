---
description: "What Flex Shrink does on a page block, when to use it, its values, and the CSS it writes."
---

# Flex Shrink

**Flex Shrink** sets how much this flex child shrinks when there is not enough room in the row.

**Flex Shrink** is in the **Layout** group in **Inspect**.

## When to use it

- Stop an icon or a logo from being squeezed (set `0`).
- Let a text block give up space first.
- Keep a button at its full width in a crowded row.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Flex Shrink**.
3. Select the child block.
4. Type a number.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number, `0` or more. `0` means never shrink. A higher number shrinks more than its neighbors. The default when you add the style is `1`.

### Good to know

- A **Width** is only a starting size in a flex row. Without **Flex Shrink** at `0`, the block can still get narrower.
- If shrinking stops items from fitting, set **[Flex Wrap](/docs/website/styles/flex-wrap)** to **Wrap** instead.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
flex-shrink: 0;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Flex Grow](/docs/website/styles/flex-grow)
- [Flex Basis](/docs/website/styles/flex-basis)
- [Min Width](/docs/website/styles/min-width)
- [Flex Wrap](/docs/website/styles/flex-wrap)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`flex-shrink` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/flex-shrink)
