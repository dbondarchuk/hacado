---
description: "What Transform does on a page block, when to use it, its values, and the CSS it writes."
---

# Transform

**Transform** moves, scales, rotates, or skews the block without changing the space it takes in the layout.

**Transform** is in the **Effects** group in **Inspect**.

## When to use it

- Make a card grow slightly on hover.
- Slide a block a few pixels as part of an entrance.
- Rotate a badge a few degrees.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Transform**.
3. Choose a preset, or choose **Custom**.
4. With **Custom**, click **Add Function**. Choose a **Function Type** and set its **Values**. Add as many functions as you need.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Presets: **None**, **Scale 50%**, **Scale 75%**, **Scale 125%**, **Scale 150%**, **Scale 200%**, **Rotate 45°**, **Rotate 90°**, **Rotate 180°**, **Rotate -45°**, **Move Right 10px**, **Move Down 10px**, **Move Left 10px**, **Move Up 10px**, **Skew X 10°**, **Skew Y 10°**, **Skew X -10°**, and **Skew Y -10°**.

**Custom** functions: **Scale**, **Scale X**, **Scale Y**, **Rotate**, **Translate X**, **Translate Y**, **Translate**, **Skew X**, **Skew Y**, and **Skew**.

### Good to know

- A transform does not move the neighbors. A scaled-up block overlaps what is next to it, so keep scale changes small, such as **Scale 125%** or less.
- To animate a transform, add a **[Transition](/docs/website/styles/transition)** on the base and put the transform on a **Hover** or **First Time In View** state.
- The point it turns or scales around is **[Transform Origin](/docs/website/styles/transform-origin)**.
- Functions are applied in the order listed. A move then a rotate is not the same as a rotate then a move.
- **None** writes no CSS at all, so it does not cancel a transform set by another variant. To go back to normal on a state, use **Custom** with **Scale** `1`, or a move of `0`.
- **Custom** starts with one **Scale** function set to `1`. Type the number you need, for example `1.05` for a 5% grow. **Translate** values have a unit; **Rotate** and **Skew** are in degrees.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
transform: scale(1.05);
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Transform Origin](/docs/website/styles/transform-origin)
- [Transition](/docs/website/styles/transition)
- [Animation](/docs/website/styles/animation)
- [Zoom](/docs/website/styles/zoom)
- [Hover effects](/docs/website/guides/hover-effects)
- [Animations](/docs/website/guides/animations)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`transform` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/transform)
