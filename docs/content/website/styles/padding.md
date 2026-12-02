---
description: "What Padding does on a page block, when to use it, its values, and the CSS it writes."
---

# Padding

**Padding** sets the space inside the block, between its edge and its content.

**Padding** is in the **Spacing** group in **Inspect**.

## When to use it

- Give a section room above and below its content.
- Make a button feel clickable by giving the label space.
- Keep text from touching the edge of a card.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Spacing** group and click **+** to add **Padding**.
3. Type a number and pick a unit for each side you need.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Four sides: **Top**, **Right**, **Bottom**, and **Left**. Each is a number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. **Auto** is not available for padding. Sides you do not set are left alone. The default when you add the style is that no side is set.

Only the sides you set are written to the CSS.

### Good to know

- Padding is inside the block, so the background color or image covers it. That makes it the right choice for the breathing room of a colored section.
- Use **rem** so the space scales with the text. `1rem` to `1.5rem` suits a card. `4rem` to `6rem` suits a section on a computer.
- Use smaller padding on phones and larger on computers with a breakpoint variant. A `6rem` section looks empty on a phone.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
padding-top: 4rem;
padding-bottom: 4rem;
```

Each side you set is its own line.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Margin](/docs/website/styles/margin)
- [Gap](/docs/website/styles/gap)
- [Background Color](/docs/website/styles/background-color)
- [Border Width](/docs/website/styles/border-width)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`padding` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/padding)
