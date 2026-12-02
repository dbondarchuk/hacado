---
description: "What Display does on a page block, when to use it, its values, and the CSS it writes."
---

# Display

**Display** sets the kind of box a block is: a full-width block, a line of inline content, a flex row or column, a grid, or nothing at all.

**Display** is in the **Layout** group in **Inspect**.

## When to use it

- Switch a container to **Flex** so its children can sit side by side and be aligned.
- Switch a container to **Grid** to lay out cards in columns.
- Set **None** to take a block out of the page at one screen size.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Layout** group and click **+** to add **Display**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Block**, **Inline**, **Inline Block**, **Flex**, **Inline Flex**, **Grid**, or **None**. The default when you add the style is **Block**.

- **Block** takes the full width and starts on a new line.
- **Inline** flows with the text around it.
- **Inline Block** flows like text but can have a width and a height.
- **Flex** lays children out in a row or a column. See **[Flex Direction](/docs/website/styles/flex-direction)**.
- **Inline Flex** is a flex box that sits in a line of text.
- **Grid** lays children out in rows and columns. See **[Grid Template Columns](/docs/website/styles/grid-template-columns)**.
- **None** removes the block from the page. It takes no space.

### Good to know

- The flex and grid styles do nothing until **Display** is **Flex** or **Grid** on the parent. If an alignment style has no effect, check this first.
- To hide a block on some screen sizes, add a variant of **Display** set to **None** on the sizes where it should disappear. **[Hide](/docs/website/styles/hide)** does the same thing with one checkbox.
- A container block may already lay out its children. Check **Generated CSS** before you add this.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
display: flex;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Flex Direction](/docs/website/styles/flex-direction)
- [Grid Template Columns](/docs/website/styles/grid-template-columns)
- [Hide](/docs/website/styles/hide)
- [Gap](/docs/website/styles/gap)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`display` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/display)
