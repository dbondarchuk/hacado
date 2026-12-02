---
description: "What Box Shadow does on a page block, when to use it, its values, and the CSS it writes."
---

# Box Shadow

**Box Shadow** draws a soft shadow around the block's box. It gives a sense of height.

**Box Shadow** is in the **Effects** group in **Inspect**.

## When to use it

- Lift a card off the page.
- Make a button feel pressable.
- Draw an inner shadow for an inset field (**Inset**).

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Box Shadow**.
3. Set **X Offset** and **Y Offset** to move the shadow.
4. Set **Blur** and **Spread**.
5. Pick a **Color**. A transparent black works well.
6. Tick **Inset** to draw the shadow inside the box.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

- **X Offset** and **Y Offset**: how far the shadow moves sideways and down, from `-50` to `50` pixels.
- **Blur**: how soft the edge is, from `0` to `100`.
- **Spread**: how much larger the shadow is than the box, from `0` to `50`.
- **Color**: the color, with transparency if you pick it.
- **Inset**: draw it inside the box.

All distances are in `px`. The default when you add the style is `0` sideways, `1px` down, `3px` blur, no spread, and a black at 10% strength.

### Good to know

- Soft shadows look better than hard ones. Use a bigger blur and a color with low strength.
- For a gentle card: `0`, `4px`, `12px` blur, black at 8% to 12%.
- Bigger offset and blur reads as higher. For a hover lift, use the same style with a larger offset and blur on the **Hover** state, with a **[Transition](/docs/website/styles/transition)** on the base.
- One shadow per variant. To stack several shadows, use **[Custom CSS](/docs/website/styles/custom-css)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
box-shadow: 0px 4px 12px 0px rgba(0, 0, 0, 0.1);
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Border Radius](/docs/website/styles/border-radius)
- [Transition](/docs/website/styles/transition)
- [Transform](/docs/website/styles/transform)
- [Text Shadow](/docs/website/styles/text-shadow)
- [Hover effects](/docs/website/guides/hover-effects)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`box-shadow` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/box-shadow)
