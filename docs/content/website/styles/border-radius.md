---
description: "What Border Radius does on a page block, when to use it, its values, and the CSS it writes."
---

# Border Radius

**Border Radius** rounds the corners of the block.

**Border Radius** is in the **Border** group in **Inspect**.

## When to use it

- Soften the corners of a card or a button.
- Make a pill-shaped button.
- Make a round avatar from a square picture.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Border** group and click **+** to add **Border Radius**.
3. Choose **All** to round every corner by the same amount, or **Individual** for **Top left**, **Top right**, **Bottom right**, and **Bottom left**.
4. Type a number and pick a unit.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. The default when you add the style is `0%`.

- `0.5rem` to `1rem` gives a gently rounded card.
- A large number such as `999px` makes a pill.
- `50%` on a square block makes a circle.

### Good to know

- Round the same amount everywhere on the page. Mixing sharp and soft corners looks unplanned.
- A picture inside a rounded card is not cut to the corner by default. Set **[Overflow](/docs/website/styles/overflow)** to **Hidden** on the card.
- With **Individual**, round only the top corners of a card that has an image above its text.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
border-radius: 0.75rem;
```

With **Individual**, each corner you set is its own line, such as `border-top-left-radius: 1rem;`.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Overflow](/docs/website/styles/overflow)
- [Border Width](/docs/website/styles/border-width)
- [Box Shadow](/docs/website/styles/box-shadow)
- [Aspect Ratio](/docs/website/styles/aspect-ratio)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`border-radius` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/border-radius)
