---
description: "What Hide does on a page block, when to use it, its values, and the CSS it writes."
---

# Hide

**Hide** removes a block from the published page.

**Hide** is in the **Layout** group in **Inspect**.

## When to use it

- Show a different block on phones than on computers.
- Keep a draft section on the page without showing it.
- Hide a block until you have the final content.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Hide**.
3. Tick the **Hide** box.
4. To hide it on some screen sizes only, add a variant with the sizes and tick **Hide** there.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A checkbox. Unticked is the default.

### Good to know

- In the builder, a hidden block is faded to 30% so you can still select and edit it. On the published page it is gone entirely and takes no space.
- A hidden block is still in the page's source. Anyone who views the source can read it. Delete the block if the content must not be public.
- Show one block on phones and another on computers: hide the first on **MD**, and hide the second on **Max MD**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
display: none;
```

In the builder, the CSS is `opacity: 0.3;` instead.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Display](/docs/website/styles/display)
- [Opacity](/docs/website/styles/opacity)
- [Pointer Events](/docs/website/styles/pointer-events)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`display` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/display)
