---
description: Build hover effects on page blocks, from color changes and lifting cards to zooming pictures, pressed buttons, focus rings, and details that appear on hover.
---

# Hover effects

A hover effect is a style that changes while the pointer is over a block. It takes two parts, and every recipe below uses them:

- A **Transition** on the normal block, so the change is smooth instead of a jump.
- A **variant** of the style that changes, limited to the **Hover** state.

## How a hover effect is built

1. Select the block and open **Inspect**.
2. In **Effects**, add **[Transition](/docs/website/styles/transition)** and keep **All 0.3s Ease**.
3. Add the style you want to change. For example, add **[Background Color](/docs/website/styles/background-color)** in **Background**, and pick the normal color.
4. On that style, click **+** on the row to add a variant.
5. Click **State: default** on the new variant. Under **Add New State**, choose **Self** and **Hover**, and click **Add**.
6. Set the hover value on that variant.

![The state popover with Hover selected](/img/website/state-popover-selected.png)

The variant now only applies while the pointer is over the block. Put the **Transition** on the normal block, not on the **Hover** variant. Then the change eases in when the pointer arrives and eases out when it leaves.

### Good to know

- **None** on **Transform**, **Filter**, and **Backdrop Filter** writes no CSS. It cannot cancel a value from another variant. To go back to normal, use **Custom** with a neutral value, such as **Scale** `1` or **Grayscale** `0`.
- A **Transition** with **All** animates every style that changes. Choose a single property, such as **Transform 0.2s Ease**, when other things on the block should not animate.
- If you see no transition while editing, check the animation button in the toolbar. When it offers **Enable animation**, transitions and animations are switched off in the editor. Press it to turn them back on. Visitors are not affected.

## Recipe: change a button's color

1. Set the **Transition** to **Background Color 0.2s Ease**.
2. Set **Background Color** to **Primary**.
3. Add a variant with **Self**, **Hover**, and choose **Accent**, or a slightly darker color.
4. Add **Text Color** variants the same way if the label color should change too.

Keep the change small. A color a step darker or lighter looks more refined than a different color.

## Recipe: lift a card

The card rises a few pixels and its shadow gets larger.

1. Set a **Transition** of **All 0.3s Ease**.
2. Add **[Box Shadow](/docs/website/styles/box-shadow)**. Set **X Offset** `0`, **Y Offset** `2`, **Blur** `8`, and keep the default color, a black at low strength.
3. Add a variant of **Box Shadow** with **Self** and **Hover**: **Y Offset** `12` and **Blur** `28`, with the same color.
4. Add **[Transform](/docs/website/styles/transform)**. Choose **Custom**, change the function to **Translate Y**, and set it to `-4` px. Limit this variant to **Hover**. Leave the base without a transform.

The card goes up by 4 pixels and the shadow spreads below it. Larger moves look jumpy. A shadow that is bigger and softer reads as height.

## Recipe: zoom a picture inside a card

The picture grows slowly when the pointer is over the whole card, and the card keeps its shape.

1. Select the **card** (the block that holds the picture). Set **[Overflow](/docs/website/styles/overflow)** to **Hidden** and add a **[Border Radius](/docs/website/styles/border-radius)**. This cuts the grown picture to the card's corners.
2. Select the **Image**. Add a **Transition**: choose **Custom**, tick **Transform**, set the **duration** to `0.6`, and keep **Ease**.
3. Add **Transform**, choose **Custom**, and set **Scale** to `1.08`. Limit this variant to the state **Parent** and **Hover**. The **Parent** list is the level up from the image. Choose **Parent** for the card that holds the image directly.

The state belongs to the picture, but it watches the card. That is how a hover on the card changes something inside it. If the picture sits inside another block inside the card, pick the matching level, such as **Grandparent**.

### Good to know

- A scale of `1.05` to `1.1` is a gentle zoom. More than that crops too much of the picture.
- A slow duration, such as `0.5` to `0.8` seconds, feels better for a picture than for a button.

## Recipe: grayscale to color

A gallery picture is gray until the pointer is over it.

1. Select the **Image**. Add a **Transition** of **Filter 0.5s Ease**.
2. Add **[Filter](/docs/website/styles/filter)** and choose **Grayscale 100%**.
3. Add a variant with **Self** and **Hover**. Choose **Custom**, change the function to **Grayscale**, and set it to `0`.

You use **Custom** and a value of `0` because **None** writes nothing and would leave the picture gray.

## Recipe: an underline that appears

For a text link or a menu item.

1. Add **[Text Decoration](/docs/website/styles/text-decoration)** and keep **None**.
2. Add a variant with **Self** and **Hover**, and choose **Underline**.

An underline does not animate, but a change of **Text Color** does. Add a **Transition** of **Color 0.2s Ease** and a hover **Text Color** if you want it softer.

## Recipe: a pressed button

A button that moves in slightly while it is pressed.

1. Set a **Transition** of **Transform 0.2s Ease**.
2. Add **Transform**, choose **Custom**, and set **Scale** to `0.97`. Limit this variant to **Self** and **Active**.

**Active** is the moment between pressing and releasing the mouse button, or while a finger is on the button. Together with a hover color, it makes the button feel responsive.

## Recipe: a visible focus ring

Keyboard visitors move through links, buttons, and form fields with the Tab key. A focus ring shows them where they are.

1. Select the **button** or the **field**.
2. Add **Box Shadow** with **X Offset** `0`, **Y Offset** `0`, **Blur** `0`, **Spread** `3`, and a color that stands out against the page, such as your **Primary** color.
3. Limit that variant to **Self** and **Focus**.

Never remove the focus indicator without replacing it.

## Recipe: show a detail when the card is hovered

A line of text or a button inside a card fades in only while the pointer is over the card.

1. Select the **detail** block. Add **[Opacity](/docs/website/styles/opacity)** and set `0`.
2. Add a **Transition** of **Opacity 0.2s Ease**.
3. Add a variant of **Opacity** with `100`. Limit it to **Parent** and **Hover**, with **Parent** being the card.

The detail takes up room even when it is invisible, so the card does not change size when it appears. Also remember that a phone has no hover. Do not hide a button the visitor needs.

### Good to know

- A block at opacity `0` can still be clicked. If that matters, add **[Pointer Events](/docs/website/styles/pointer-events)** set to **None**, and a variant with **Auto** for the hover.

## Check the result

1. Open **Preview**.
2. Move the pointer onto the block, and off again. It should ease both ways.
3. Press **Tab** to check focus effects.
4. Reduce the window to a phone width. Anything that only appears on hover should still make sense without it.

## Related

- [Transition](/docs/website/styles/transition)
- [Transform](/docs/website/styles/transform)
- [Box Shadow](/docs/website/styles/box-shadow)
- [Animations](/docs/website/guides/animations)
- [How styles work](/docs/website/pages/styles)
