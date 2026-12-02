---
description: "What Custom CSS does on a page block, when to use it, its values, and the CSS it writes."
---

# Custom CSS

**Custom CSS** lets you write CSS declarations yourself, for things the other styles do not cover.

**Custom CSS** is in the **Miscellaneous** group in **Inspect**.

## When to use it

- Stack several shadows on one block.
- Use a CSS property that has no style of its own.
- Fine-tune something that the visual controls cannot express.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Miscellaneous** group and click **+** to add **Custom CSS**.
3. Add **Custom CSS**.
4. Type declarations in the box, one per line, such as `letter-spacing: 0.05em;`.
5. Check **Generated CSS** to see that it is written as you typed it.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Free text. It is copied to the page exactly as typed, with no checks. The default when you add the style is empty.

### Good to know

- Use it last. A visual style is easier to maintain, works in every breakpoint and state, and keeps working if the product changes.
- Type declarations (`property: value;`). A selector with braces is not what this box is for.
- A typing mistake can break the rest of the block's CSS. If a block looks wrong after you add this, clear the box first.
- A variant of **Custom CSS** can have a breakpoint or a state, like any other style.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
box-shadow: 0 1px 2px rgba(0,0,0,.1), 0 8px 24px rgba(0,0,0,.12);
```

Whatever you type is written as it is.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Box Shadow](/docs/website/styles/box-shadow)
- [Content](/docs/website/styles/content)
- [Transform](/docs/website/styles/transform)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
