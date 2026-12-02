---
description: "What Flex Wrap does on a page block, when to use it, its values, and the CSS it writes."
---

# Flex Wrap

**Flex Wrap** sets whether the children of a flex block stay on one line or wrap onto more lines when they run out of room.

**Flex Wrap** is in the **Layout** group in **Inspect**.

## When to use it

- Let a row of cards drop onto a second line on a narrow screen.
- Keep a row of badges on one line.
- Wrap tags or buttons like words in a paragraph.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Flex Wrap**.
3. Set **[Display](/docs/website/styles/display)** to **Flex** on the same block.
4. Choose **No Wrap**, **Wrap**, or **Wrap Reverse**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**No Wrap**, **Wrap**, or **Wrap Reverse**. The default when you add the style is **No Wrap**.

- **No Wrap** keeps everything on one line and shrinks children to fit.
- **Wrap** starts a new line when the children do not fit.
- **Wrap Reverse** wraps, and stacks the lines from the bottom up.

### Good to know

- With **Wrap**, set a **[Min Width](/docs/website/styles/min-width)** or **[Flex Basis](/docs/website/styles/flex-basis)** on the children. Without one, the children shrink and never wrap.
- Use **[Gap](/docs/website/styles/gap)** for the space between wrapped items. It works in both directions.
- To space wrapped lines apart, see **[Align Content](/docs/website/styles/align-content)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
flex-wrap: wrap;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Flex Direction](/docs/website/styles/flex-direction)
- [Flex Basis](/docs/website/styles/flex-basis)
- [Gap](/docs/website/styles/gap)
- [Align Content](/docs/website/styles/align-content)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`flex-wrap` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/flex-wrap)
