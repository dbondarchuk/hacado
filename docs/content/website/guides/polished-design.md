---
description: Make a page look finished with consistent spacing, readable type, brand colors, soft corners and shadows, and styles that adapt to phones.
---

# Polished design

A page looks finished when its parts agree with each other. This guide is a short list of habits, with the styles and values that put them into practice. None of it needs a design background.

## Use your brand, not one-off values

Pick colors and fonts from your brand wherever a style offers them. When you change the brand later, every block that points at it follows.

- For **Text Color**, **Background Color**, and **Border Color**, choose a brand color instead of a custom color.
- For **Font Family**, choose one of the brand fonts.
- Use the matching pair. **Primary text** is made to sit on **Primary**, **Card text** on **Card**, and **Secondary text** on **Secondary**.

## Space is most of the design

Most pages that look cramped need more space, not more decoration. Give each section room, and keep the same few sizes everywhere.

A scale to start from, in `rem` (1 rem is about 16 px):

| Use | Value |
| --- | --- |
| Tight, such as an icon and its label | `0.25rem` to `0.5rem` |
| Between related items, such as a heading and its text | `0.75rem` to `1rem` |
| Inside a card, or between cards | `1.5rem` to `2rem` |
| Above and below a section on a phone | `3rem` to `4rem` |
| Above and below a section on a computer | `5rem` to `7rem` |

Put the padding of a section on the section with **[Padding](/docs/website/styles/padding)**, so its background color covers the space. Put the space between siblings on the parent with **[Gap](/docs/website/styles/gap)** rather than a margin on each child.

### Good to know

- Using `rem` keeps spacing in step with text size, so everything scales together.
- If two spaces look different but are meant to be the same, they probably are not the same number. Check both.

## Make text easy to read

| Style | Try |
| --- | --- |
| **[Font Size](/docs/website/styles/font-size)** | Body text around `1rem`. Headings noticeably larger, with at least one step between each level. |
| **[Line Height](/docs/website/styles/line-height)** | `1.5` to `1.7` for paragraphs. `1.1` to `1.3` for large headings, since big text needs less space between lines. |
| **[Max Width](/docs/website/styles/max-width)** | `40rem` to `45rem` for a paragraph. Lines that run the full width of a computer screen are tiring to read. |
| **[Font Weight](/docs/website/styles/font-weight)** | Use two weights, regular and a bold for emphasis, instead of many. |
| **[Letter Spacing](/docs/website/styles/letter-spacing)** | A little extra, such as `0.1rem`, on small uppercase labels. Leave large headings alone. |
| **[Text Alignment](/docs/website/styles/text-align)** | Left for paragraphs. Center only for short text, such as a heading and one line below it. |

Contrast matters more than style. If the text is hard to read on a phone in daylight, it is hard to read.

## Keep corners, borders, and shadows consistent

Choose one amount and reuse it.

- **[Border Radius](/docs/website/styles/border-radius)**: `0.5rem` to `1rem` for cards and buttons. Use the same value on every card.
- **[Border Width](/docs/website/styles/border-width)**: `1px` with the **Border** brand color for quiet outlines.
- **[Box Shadow](/docs/website/styles/box-shadow)**: soft and low. A small vertical offset, a larger blur, and a color at low strength. Hard dark shadows look dated.

Rounded corners cut nothing by default. If a picture inside a rounded card has square corners, set **[Overflow](/docs/website/styles/overflow)** to **Hidden** on the card.

## Recipe: a card that looks finished

1. Select the card block. Set **Background Color** to **Card** and **Text Color** to **Card text**.
2. Add **Padding** of `1.5rem` on every side.
3. Add **Border Radius** of `0.75rem`.
4. Add **Border Width** `1px`, **Border Style** **Solid**, and **Border Color** **Border**.
5. Add **Box Shadow**: **Y Offset** `2`, **Blur** `8`, and keep the default color.
6. Add **Gap** of `0.75rem` and **Display** **Flex** with **Flex Direction** **Column**, so its content stacks evenly.
7. Set **Overflow** to **Hidden** if the card holds a picture at its top.

## Recipe: a readable text column

1. Select the block that holds the text.
2. Set **Max Width** to `40rem`.
3. Set **Margin** **Left** and **Right** to **Auto**, so the column sits in the middle.
4. Set **Line Height** to `1.6` on the text.

## Recipe: a hero with text on a photo

1. Select the hero and add a **Background Image** from your photos, with **Background Size** **Cover** and a **Background Position** that keeps the subject in view.
2. Add **Background Color** with a dark color and set **Background Blend Mode** to **Multiply**. The photo darkens evenly. If it becomes too dark, lower it with **Background Color Opacity**.
3. Set **Text Color** to a light color, such as **Primary text** or a custom white.
4. Add **Padding** of `4rem` on a phone and `7rem` on a computer by adding a second variant limited to **MD**.

Check the text against the brightest part of the photo, on a phone.

## Recipe: gradient text

1. Select the heading.
2. Add **Background Image**, choose **Gradient**, and set the colors.
3. Add **Background Clip** and choose **Text**.
4. Set **Text Color** to **Transparent**.

The gradient shows only inside the letters.

## Recipe: a frosted header

1. Select the header block. Add **Background Color** and **Background Color Opacity** `70`.
2. Add **Backdrop Filter** and choose **Blur 4px**.
3. Add **Position** **Sticky** and **Inset** **Top** `0`, and a **Z-Index** such as `50`, so it stays on top while the page scrolls.

## Design for the phone first

Most visitors see your page on a phone. Style the narrow version first, then add variants for larger screens.

1. Click **+** on a style row to add a variant, and click **Any size**.
2. Tick the breakpoints it should apply to. **MD** and the other plain names mean that size and larger. **Max MD** and the others with **Max** mean that size and smaller.
3. Set the larger or smaller value.

Typical changes between a phone and a computer:

- **Padding** gets larger on a computer.
- **Font Size** of a big heading gets larger.
- A row of items stacks in a **Flex Direction** **Column** on a phone and sits in a **Row** on a computer.
- A grid goes from one column to several, or use `repeat(auto-fit, minmax(250px, 1fr))` and let it decide.

Use the preview widths in the toolbar to check each size. See **[Working with blocks](/docs/website/blocks/working-with-blocks)** and **[The builder](/docs/website/pages/builder)**.

## A short checklist before you publish

- Does every section have enough space above and below?
- Is the body text at least `1rem` and the line height at least `1.5`?
- Do all cards share the same corner radius and shadow?
- Are the colors brand colors?
- Is the contrast good on a phone?
- Does each hover effect make sense without a pointer?
- Did you look at the phone, tablet, and computer widths?
- Does any animation play more than once, or on too many blocks?

## Related

- [Hover effects](/docs/website/guides/hover-effects)
- [Animations](/docs/website/guides/animations)
- [Layout recipes](/docs/website/guides/layout-recipes)
- [How styles work](/docs/website/pages/styles)
