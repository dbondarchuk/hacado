---
description: "What Word Break does on a page block, when to use it, its values, and the CSS it writes."
---

# Word Break

**Word Break** sets where a long word is allowed to break onto the next line.

**Word Break** is in the **Typography** group in **Inspect**.

## When to use it

- Stop a long web address from pushing a card wider than the screen.
- Keep words whole in languages that do not use spaces.
- Break a long word at any letter in a narrow column.

## How to use it

1. Select the block and open **Inspect**.
2. Open the **Typography** group and click **+** to add **Word Break**.
3. Choose a value from the list.

To change it only at a screen size or in a state such as **Hover**, add a variant. **[How styles work](/docs/website/pages/styles)** explains variants, breakpoints, and states.

## What you can set

- **Normal**: break at normal places only. The default when you add the style.
- **Break All**: allow a break between any two letters.
- **Keep All**: do not break inside words in Chinese, Japanese, or Korean text. Other text is normal.
- **Break Word**: break long words only when they would not otherwise fit.

### Good to know

- The home page heading uses this together with **Overflow Wrap** so a long word never sticks out.
- **Break All** breaks words that fit on a line too. Use it only for strings that have to break, such as addresses.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
word-break: break-word;
```

## Works on

Every block that has styles in **Inspect**. **[Page Layout](/docs/website/blocks/page-layout)**, **[Conditional Container](/docs/website/blocks/conditional-container)**, **[Lightbox](/docs/website/blocks/lightbox)**, and **[Redirect](/docs/website/blocks/redirect)** have no styles.

## Related

- [Overflow Wrap](/docs/website/styles/overflow-wrap)
- [White Space](/docs/website/styles/white-space)
- [Text Overflow](/docs/website/styles/text-overflow)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`word-break` on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/word-break)
