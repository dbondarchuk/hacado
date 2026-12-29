---
description: Rating Stars block. A star rating, with filled and optional empty stars.
---

# Rating Stars

**Rating Stars** shows a score as stars. Use it for a review, a rating, or any scale you want as stars instead of a number.

## Where it goes

Anywhere on a page or in a footer. It can also sit inline, inside a heading, button, or link.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Rating** | How many stars are filled. A number, such as `4.5`, or an expression, such as `{{ review.rating }}`. A fraction fills part of the last star. |
| **Total stars** | The scale. Usually **5**. The highest value is **10**. |
| **Show unfilled stars** | When on, empty outline stars fill the rest of the scale. When off, only filled stars are shown, including a partial last star. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Size** | **Extra Small**, **Small**, **Medium**, **Large**, **Extra Large**, or **2X Large**. |
| **Fill** | The fill color of each filled star. |

## What a new block looks like

- Five filled stars, `1rem` square each, with fill set to the text color.

## Good to know

- Size, color, and fill apply to **each star**, not the row.
- Empty stars keep an outline. **Fill** colors the filled ones.
- Bind a live score with Mustache, for example `{{ review.rating }}` inside a **[Repeatable](/docs/website/pages/repeatable)** review. The **[Google reviews](/docs/apps/google-business-profile)** template does this by default.
- A row of stars with no number next to it is described to a screen reader as the score over the scale, such as `4.5 / 5`.

## Styles

**Rating Stars** uses the shared style list. These are the ones you will reach for most:

- [Width](/docs/website/styles/width)
- [Height](/docs/website/styles/height)
- [Margin](/docs/website/styles/margin)
- [Text Color](/docs/website/styles/color)

It also offers [Fill](/docs/website/styles/fill), which most blocks do not.

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Icon](/docs/website/blocks/icon)
- [Inline Container](/docs/website/blocks/inline-container)
- [Google Business Profile](/docs/apps/google-business-profile)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
