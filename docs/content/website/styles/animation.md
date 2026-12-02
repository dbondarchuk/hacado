---
description: "What Animation does on a page block, when to use it, its values, and the CSS it writes."
---

# Animation

**Animation** runs a ready-made keyframe animation on the block, such as a fade in, a slide, or a pulse.

**Animation** is in the **Effects** group in **Inspect**.

## When to use it

- Fade a hero in when the page opens.
- Draw attention to a button with a gentle pulse.
- Reveal a block as the visitor scrolls to it.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Animation**.
3. Add **Animation** and choose a name in **Animation Name**.
4. Set **Animation Duration**, **Animation Iteration Count**, **Animation Direction**, **Animation Timing Function**, **Animation Fill Mode**, and **Animation Delay**.
5. To play it when the block scrolls into view, give the variant the **First Time In View** state.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

- **Animation Name**: **None**, **Reveal**, **Fade In**, **Fade Out**, **Slide In Left**, **Slide In Right**, **Slide In Up**, **Slide In Down**, **Slide Out Left**, **Slide Out Right**, **Slide Out Up**, **Slide Out Down**, **Scale In**, **Scale Out**, **Bounce In**, **Bounce Out**, **Rotate In**, **Rotate Out**, **Flip In X**, **Flip Out X**, **Flip In Y**, **Flip Out Y**, **Zoom In**, **Zoom Out**, **Pulse**, **Shake**, **Wiggle**, **Tada**, **Swing**, **Rubber Band**, **Light Speed In**, **Light Speed Out**, **Hinge**, **Roll In**, **Roll Out**, or **Blink**.
- **Animation Duration**: `0` to `10` seconds. The default is `1`.
- **Animation Iteration Count**: **Infinite**, or **Custom** with a number from `1` to `100`. The default is **Infinite**.
- **Animation Direction**: **Normal**, **Reverse**, **Alternate**, or **Alternate Reverse**. The default is **Normal**.
- **Animation Timing Function**: **Ease**, **Linear**, **Ease In**, **Ease Out**, **Ease In Out**, **Step Start**, or **Step End**. The default is **Ease**.
- **Animation Fill Mode**: **None**, **Forwards**, **Backwards**, or **Both**. The default is **None**.
- **Animation Delay**: `0` to `10` seconds. The default is `0`.

When you add the style, **Animation Name** is **None**, so nothing happens until you choose a name.

### Good to know

- The default **Animation Iteration Count** is **Infinite**. For an entrance, set it to **Custom** `1`, or the block keeps repeating.
- **Reveal** is a soft fade that rises about a short distance into place. It is the one to use for entrances.
- Set **Animation Fill Mode** to **Forwards** or **Both** so the block stays where the animation ends, instead of jumping back.
- Use **Animation Delay** to stagger a row of blocks: `0`, `0.15`, `0.3` seconds.
- Moving things draw the eye. One or two animated blocks on a page is plenty.
- While you edit, the animations play in the canvas. If they get in your way, use **Disable animation** in the toolbar. It turns off all transitions and animations in the editor only. Visitors still see them.

![The Animation style, with name, duration, iteration count, direction, timing function, fill mode, and delay](/img/website/animation-editor.png)

The options are in the picture above. More examples are in **[Animations](/docs/website/guides/animations)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
animation-name: reveal;
animation-duration: 0.7s;
animation-iteration-count: 1;
animation-direction: normal;
animation-timing-function: ease;
animation-fill-mode: both;
animation-delay: 0.2s;
```

Each setting is its own line. The delay is only written when it is more than `0`. **Animation Name** set to **None** writes nothing.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Transition](/docs/website/styles/transition)
- [Transform](/docs/website/styles/transform)
- [Opacity](/docs/website/styles/opacity)
- [Filter](/docs/website/styles/filter)
- [Animations](/docs/website/guides/animations)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`animation` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/animation)
