---
description: "What Overflow Wrap does on a page block, when to use it, its values, and the CSS it writes."
---

# Overflow Wrap

**Overflow Wrap** sets whether a word that is too long for its line may be broken so it stays inside the block.

**Overflow Wrap** is in the **Typography** group in **Inspect**.

## When to use it

- Keep an email address or a long link inside a narrow card.
- Stop a long word from creating sideways scrolling on a phone.
- Protect a heading from a very long translated word.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Overflow Wrap**.
3. Choose **Normal**, **Break Word**, or **Anywhere**.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

- **Normal**: never break inside a word. A long word can stick out. The default when you add the style.
- **Break Word**: break a long word only when it would otherwise stick out.
- **Anywhere**: like **Break Word**, and the broken pieces also count when the block works out its own minimum width.

### Good to know

- **Normal** writes nothing to the CSS, so you will not see a line for it in **Generated CSS**.
- If a long word still sticks out, try **Anywhere**, or add **[Word Break](/docs/website/styles/word-break)**.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
overflow-wrap: break-word;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Word Break](/docs/website/styles/word-break)
- [White Space](/docs/website/styles/white-space)
- [Text Overflow](/docs/website/styles/text-overflow)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`overflow-wrap` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-wrap)
