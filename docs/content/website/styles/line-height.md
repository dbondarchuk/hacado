---
description: "What Line Height does on a page block, when to use it, its values, and the CSS it writes."
---

# Line Height

**Line Height** sets the height of each line of text. It controls how tight or airy a paragraph looks.

**Line Height** is in the **Typography** group in **Inspect**.

## When to use it

- Make body text easier to read with a bit more space between lines.
- Tighten a large heading that wraps onto two or three lines.
- Match the height of a button label to the height of the button.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Line Height**.
3. Type a number. Leave the unit empty for a multiplier, or pick a unit.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number. With no unit it is a multiplier of the font size, so `1.5` means 1.5 times the text size. With a unit it is a fixed height in **px**, **rem**, **%**, **vh**, or **vw**. The default when you add the style is `1.125` with no unit.

### Good to know

- Prefer a number with no unit. It scales with the text, so it stays right when the font size changes at a breakpoint.
- Body text reads well at about `1.4` to `1.6`. Large headings look best at `1` to `1.2`.
- A line height that is too small makes the lines touch. A heading wrapped onto three lines at `1.6` looks broken apart.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
line-height: 1.5;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Font Size](/docs/website/styles/font-size)
- [Letter Spacing](/docs/website/styles/letter-spacing)
- [Padding](/docs/website/styles/padding)
- [Gap](/docs/website/styles/gap)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`line-height` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/line-height)
