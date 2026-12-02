---
description: "What Font Family does on a page block, when to use it, its values, and the CSS it writes."
---

# Font Family

**Font Family** sets the typeface of the text in the block. Like color, it is inherited by the blocks inside.

**Font Family** is in the **Typography** group in **Inspect**.

## When to use it

- Use a display font for headings and a quiet one for paragraphs.
- Give one block an accent font, such as a script font for a quote.
- Go back to the page font after a parent changed it, with **Inherit**.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Font Family**.
3. Open the font picker.
4. Choose **Inherit**, one of your three brand fonts, or a font from the catalog.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

**Inherit** keeps the font of the block around it. This is the default.

The three brand fonts are **Primary**, **Secondary**, and **Tertiary**. They come from your brand settings, so changing the brand changes every block that points at one.

The picker also lists catalog fonts by name, and plain system fonts as a safe fallback.

### Good to know

- Two fonts is plenty. Use one for headings and one for body text. A third is for the rare accent.
- Choose a brand font over a catalog name when you can. A brand font keeps the whole site consistent after a rebrand.
- **Font Weight** and **Font Style** apply to whichever font you choose. If a font has no bold, the browser fakes it.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
font-family: "Playfair Display", serif;
```

The example is what a catalog font looks like. A brand font is written as a reference to that brand font.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Font Size](/docs/website/styles/font-size)
- [Font Weight](/docs/website/styles/font-weight)
- [Font Style](/docs/website/styles/font-style)
- [Letter Spacing](/docs/website/styles/letter-spacing)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`font-family` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/font-family)
