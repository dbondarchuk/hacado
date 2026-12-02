---
description: "What Content does on a page block, when to use it, its values, and the CSS it writes."
---

# Content

**Content** sets what a **Before** or **After** decoration contains. Those decorations show nothing until they have content.

**Content** is in the **Miscellaneous** group in **Inspect**.

## When to use it

- Add a small arrow or a dash after a link.
- Draw a decorative line or shape before a heading.
- Add a label from an attribute.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Miscellaneous** group and click **+** to add **Content**.
3. Add a variant of **Content** and give it the **Before (::before)** or **After (::after)** state.
4. Type the content in the field, with quotes around text.
5. Style the same state on other styles, for example **Width**, **Height**, and **Background Color**, to draw a shape.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

Text in the CSS form. Examples: `""` for an empty decoration, `"→"` for an arrow, `" "` for a space, `none` for nothing, or `attr(data-label)` to read an attribute. The default when you add the style is `""`.

### Good to know

- For a decoration made of a shape, use `""`, then give the same state a **Width**, a **Height**, and a **Background Color**.
- Content added this way is decoration. Do not use it for words that matter, because some screen readers skip it and visitors cannot select it.
- The quotes are part of the value. `→` without quotes does not work. `"→"` does.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
content: "→";
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Custom CSS](/docs/website/styles/custom-css)
- [Position](/docs/website/styles/position)
- [Width](/docs/website/styles/width)
- [Height](/docs/website/styles/height)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`content` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/content)
