---
description: Add entrance animations, staggered rows, scroll reveals, attention grabbers, and loops to page blocks with the Animation style.
---

# Animations

An animation moves or fades a block on its own, without the visitor pointing at it. This guide covers the common cases: a block that appears as the page loads or scrolls into view, a row that arrives one item after another, and a block that draws the eye.

## Pick the right tool

| You want | Use |
| --- | --- |
| A smooth change when the visitor points at something | A **[Transition](/docs/website/styles/transition)** and a **Hover** variant. See **[Hover effects](/docs/website/guides/hover-effects)**. |
| A block that arrives when it scrolls into view | An **[Animation](/docs/website/styles/animation)** on the **First Time In View** state. |
| A block that keeps moving | An **Animation** with **Animation Iteration Count** set to **Infinite**. |
| A fixed move or size, no motion | **[Transform](/docs/website/styles/transform)**. |

## How the Animation style is set up

Add **Animation** from **Effects**. It has seven settings:

![The Animation style, with name, duration, iteration count, direction, timing function, fill mode, and delay](/img/website/animation-editor.png)

- **Animation Name** is the ready-made motion, such as **Fade In** or **Slide In Up**.
- **Animation Duration** is how long one run takes, from `0` to `10` seconds.
- **Animation Iteration Count** is how many times it runs: **Infinite**, or **Custom** with a number from `1` to `100`.
- **Animation Direction** is **Normal**, **Reverse**, **Alternate**, or **Alternate Reverse**. The alternate choices play forward, then backward.
- **Animation Timing Function** is the speed curve. **Ease** starts and ends gently. **Linear** is constant.
- **Animation Fill Mode** is what the block looks like before and after it runs. **Both** applies the first frame during the delay and holds the last frame at the end.
- **Animation Delay** is how long to wait before it starts, from `0` to `10` seconds.

When you add **Animation**, its name is **None**, which does nothing. Choose a name first. After that it repeats forever, because **Animation Iteration Count** starts on **Infinite**. Change it to **Custom** and `1` for anything that should play once.

### Good to know

- While you edit, animations play in the canvas. If they get in your way, use the animation button in the toolbar. **Disable animation** stops all transitions and animations in the editor only. Visitors still see them.
- The names are grouped by how they behave. **In** names bring a block in, **Out** names take it away, and the rest are loops or attention grabbers.

## Recipe: fade a block in when it scrolls into view

This is the entrance used in the page templates.

1. Select the block and open **Inspect**. In **Effects**, add **Animation**.
2. Choose **Reveal**. It fades the block in while it rises slightly into place.
3. Set **Animation Duration** to `0.7`, **Animation Iteration Count** to **Custom** with `1`, **Animation Direction** to **Normal**, **Animation Timing Function** to **Ease**, and **Animation Fill Mode** to **Both**.
4. Click **State: default** and choose **Self** and **First Time In View**, then **Add**.

The animation starts the first time about a tenth of the block is on the screen, and it does not play again if the visitor scrolls away and back. Use **In View** instead if you want a state that follows the block in and out of view.

### Good to know

- **First Time In View** needs the block to be scrolled to. A block that is already on screen when the page opens starts at once.
- Apply the entrance to a section or to a few key blocks, not to every block. When everything moves, nothing stands out.
- Keep it under a second. A long entrance makes the visitor wait for the content.

## Recipe: stagger a row of cards

The cards arrive one after another, left to right.

1. Give each card the **Reveal** animation from the recipe above.
2. Set **Animation Delay** on the first card to `0`, on the second to `0.1`, and on the third to `0.2`.

Steps of `0.1` to `0.15` seconds feel like a wave. Larger steps feel slow. For a long row, stop adding delay after the fourth or fifth card.

## Recipe: slide in from the side

Good for an image next to text.

1. Add **Animation** and choose **Slide In Left** for an image on the left, or **Slide In Right** for one on the right.
2. Set **Animation Duration** to `0.8`, **Animation Iteration Count** to **Custom** `1`, and **Animation Fill Mode** to **Both**.
3. Limit the variant to **Self** and **First Time In View**.

If the block sticks out sideways while it moves, set **[Overflow](/docs/website/styles/overflow)** to **Hidden** on the block that contains it, so the page does not get a horizontal scrollbar.

## Recipe: a button that draws the eye

1. Select the button and add **Animation**.
2. Choose **Pulse**, and keep **Animation Iteration Count** on **Infinite**.
3. Set **Animation Duration** to `2` so it is slow and calm.

A pulse is an invitation, not an alarm. Use it on one button on the page, the one you want clicked. For a subtle loop, **Swing** or **Pulse** with **Animation Direction** set to **Alternate** are the calmest. **Shake**, **Wiggle**, **Tada**, and **Rubber Band** are better for a moment, such as when something needs the visitor's attention, with a count of `1` or `2`.

## Recipe: play an animation on hover

1. Add **Animation**, choose **Pulse**, and set **Animation Iteration Count** to **Custom** `1`.
2. Limit the variant to **Self** and **Hover**.

The animation plays once each time the pointer arrives. For a continuous effect while the pointer stays, set **Animation Iteration Count** to **Infinite**.

## Recipe: an entrance only on larger screens

You can limit an animation to a screen size, as with any other style.

1. Add the **Animation** variant for **Reveal**, with **First Time In View**.
2. Click **Any size** on that variant and tick **SM**.

The entrance now plays from the small breakpoint up, and the block simply appears on a narrower phone. **None** as the animation name writes no CSS, so a second variant cannot switch an animation off. Limit the variant that has the animation instead.

## Which names to use

| For | Names |
| --- | --- |
| Entrances | **Reveal**, **Fade In**, **Slide In Left**, **Slide In Right**, **Slide In Up**, **Slide In Down**, **Scale In**, **Zoom In**, **Bounce In**, **Rotate In**, **Flip In X**, **Flip In Y**, **Light Speed In**, **Roll In** |
| Exits | **Fade Out**, **Slide Out Left**, **Slide Out Right**, **Slide Out Up**, **Slide Out Down**, **Scale Out**, **Zoom Out**, **Bounce Out**, **Rotate Out**, **Flip Out X**, **Flip Out Y**, **Light Speed Out**, **Roll Out**, **Hinge** |
| Attention | **Pulse**, **Shake**, **Wiggle**, **Tada**, **Swing**, **Rubber Band**, **Blink** |

For most pages, **Reveal**, **Fade In**, and **Slide In Up** are all you need.

## Check the result

1. Open **Preview**.
2. Scroll to the block to see the entrance.
3. Reload the page and watch it again. A **First Time In View** animation plays once per visit.
4. Look at a phone width.

## Related

- [Animation](/docs/website/styles/animation)
- [Transition](/docs/website/styles/transition)
- [Hover effects](/docs/website/guides/hover-effects)
- [How styles work](/docs/website/pages/styles)
