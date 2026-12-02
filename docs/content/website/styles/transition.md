---
description: "What Transition does on a page block, when to use it, its values, and the CSS it writes."
---

# Transition

**Transition** animates a change smoothly, instead of jumping, when a style changes, such as a color on hover.

**Transition** is in the **Effects** group in **Inspect**.

## When to use it

- Fade a button to a new color when the pointer is over it.
- Make a card lift smoothly.
- Ease a block's change between screen sizes or states.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Transition**.
3. Add **Transition** to the block that changes. Pick a preset such as **All 0.3s Ease**.
4. Add a variant of the style that should change, such as **[Background Color](/docs/website/styles/background-color)**, and give it a state such as **Hover**.
5. To pick the properties yourself, choose **Custom**, tick the **properties**, and set the **duration** and the **timing function**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Presets: **None**, **All 0.2s Ease**, **All 0.3s Ease**, **All 0.5s Ease**, **All 0.2s Ease In**, **All 0.2s Ease Out**, **All 0.2s Ease In Out**, **Opacity 0.2s Ease**, **Transform 0.2s Ease**, **Background Color 0.2s Ease**, **Color 0.2s Ease**, **Border Color 0.2s Ease**, **Filter 0.2s Ease**, and **Filter 0.5s Ease**.

**Custom** gives you:

- **Properties**: any of **All**, **None**, **Opacity**, **Transform**, **Background Color**, **Color**, **Border Color**, **Filter**, **Width**, **Height**, **Padding**, **Margin**, **Border Width**, **Border Radius**, **Box Shadow**, **Font Size**, **Font Weight**, **Letter Spacing**, **Line Height**, and **Inset**.
- **Duration**: from `0` to `10` seconds, in steps of 0.1.
- **Timing function**: **Ease**, **Linear**, **Ease In**, **Ease Out**, **Ease In Out**, **Step Start**, or **Step End**.

The default when you add the style is **All 0.3s Ease**.

### Good to know

- Put the **Transition** on the normal variant, the one with no state, not on the **Hover** one. Then the block animates both when the pointer arrives and when it leaves.
- `0.2s` to `0.3s` feels responsive. Over half a second feels slow for a button.
- **All** animates everything that changes. That is fine for small blocks, but a big block that changes layout can look jumpy. List the properties when it matters.
- A transition only animates between values it can calculate. A change from one **Display** to another does not animate.
- If you see no transition while editing, check the animation button in the toolbar. When it offers **Enable animation**, transitions and animations are switched off in the editor only.

## Example: a button that changes color on hover

1. Select the button and open **Inspect**.
2. Under **Effects**, add **Transition** and keep **All 0.3s Ease**.
3. Under **Background**, add **Background Color** and pick your color.
4. Click **+** on the **Background Color** row to add a variant.
5. Click **State: default**, choose **Self** and **Hover**, and click **Add**.
6. Pick the hover color on that variant.

![The Transition style on a button, set to All 0.3s Ease](/img/website/transition-editor.png)

Point at the block in **Preview** to see it. More effects are in **[Hover effects](/docs/website/guides/hover-effects)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
transition: all 0.3s ease;
```

A custom transition lists its properties, such as `transition: background-color 0.2s ease;`.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Transform](/docs/website/styles/transform)
- [Opacity](/docs/website/styles/opacity)
- [Background Color](/docs/website/styles/background-color)
- [Animation](/docs/website/styles/animation)
- [Hover effects](/docs/website/guides/hover-effects)
- [Animations](/docs/website/guides/animations)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`transition` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/transition)
