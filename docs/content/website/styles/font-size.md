---
description: "What Font Size does on a page block, when to use it, its values, and the CSS it writes."
---

# Font Size

**Font Size** sets how large the text is. Anything inside the block that does not set its own size follows it.

**Font Size** is in the **Typography** group in **Inspect**.

## When to use it

- Make a heading big enough to be the first thing a visitor reads.
- Shrink fine print, such as a note under a form.
- Scale a heading up on larger screens with a variant.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Font Size**.
3. Type a number and pick a unit, or choose a value from the list.
4. To change the size on larger screens, add a variant on **MD** or **LG**. See [How styles work](/docs/website/pages/styles).

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

A number with a unit: **px**, **rem**, **%**, **vh**, or **vw**. The default when you add the style is `16px`.

- **px** is a fixed size.
- **rem** is relative to the page text size. 1rem is 16px for most visitors. A visitor who increases their browser text size gets larger text.
- **%** is relative to the size of the block around it.
- **vw** and **vh** are a share of the window width and height. `5vw` is 5% of the window width, so the text grows and shrinks with the window.

### Good to know

- Use **rem** for text. It respects what the visitor chose in their browser.
- Use a big step between levels. A heading at 2.5rem over a body at 1rem reads as a heading. 1.2rem over 1rem does not.
- The home page heading in the builder uses three variants: `1.62rem` on phones, `2.61rem` from **MD**, and `4.5rem` from **LG**. Mobile first, then grow.
- Avoid **vw** for body text. It can get unreadably small on a narrow phone.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
font-size: 1.62rem;

@media (min-width: 48rem) {
  font-size: 2.61rem;
}
```

The second rule comes from an **MD** variant.

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Line Height](/docs/website/styles/line-height)
- [Font Weight](/docs/website/styles/font-weight)
- [Letter Spacing](/docs/website/styles/letter-spacing)
- [Font Family](/docs/website/styles/font-family)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`font-size` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/font-size)
