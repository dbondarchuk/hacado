---
description: "What Transform Origin does on a page block, when to use it, its values, and the CSS it writes."
---

# Transform Origin

**Transform Origin** sets the point that **Transform** scales and rotates around.

**Transform Origin** is in the **Effects** group in **Inspect**.

## When to use it

- Make a block grow from its bottom-left corner instead of its center.
- Make a badge swing from its top edge.
- Rotate a line around one end.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Effects** group and click **+** to add **Transform Origin**.
3. Set a **[Transform](/docs/website/styles/transform)** first.
4. Choose a position from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Center**, **Top**, **Top Left**, **Top Right**, **Left**, **Right**, **Bottom**, **Bottom Left**, or **Bottom Right**. The default when you add the style is **Center**.

### Good to know

- It does nothing on its own. It only changes what a **Transform** does.
- A line that should grow from the left, like an underline, needs **Left** here, with **Scale X** in the transform.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
transform-origin: bottom left;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Transform](/docs/website/styles/transform)
- [Transition](/docs/website/styles/transition)
- [Animation](/docs/website/styles/animation)
- [Hover effects](/docs/website/guides/hover-effects)
- [Animations](/docs/website/guides/animations)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`transform-origin` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-origin)
