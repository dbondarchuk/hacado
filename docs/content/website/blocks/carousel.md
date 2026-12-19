---
description: Carousel block. A row of blocks you can move through.
---

# Carousel

**Carousel** shows its children as slides. A visitor moves through them with the buttons, by swiping, or automatically. Each slide can hold a whole block, such as a card, or a picture.

If a child is **Repeatable**, each item becomes its own slide. That is how a live list, such as Instagram posts, can fill the carousel.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Navigation** | Shows the previous and next buttons. |
| **Navigation placement** | When **Navigation** is on, choose **Over slides** to put the buttons on the slides, or **Below slides** to give them a separate row. |
| **Loop** | From the last slide, goes round to the first. |
| **Scale** | Makes the slides that are not in front a little smaller, for a sense of depth. |
| **Slide alignment** | **Start** or **Center**. Where the current slide sits in the viewport. |
| **Auto play** | Moves on by itself. When it is on, **Auto Play Speed** appears. |
| **Auto Play Speed** | Seconds between slides, from `1` to `30`. It starts at `5`. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Items per slide** | **Mobile optimized**, **Tablet optimized**, or **Desktop optimized**. |
| **Children position** | **Start**, **Center**, **End**, or **Stretch**. |

## What a new block looks like

- **Navigation** on, with a `0.5rem` gap between slides.
- **Items per slide** is `1` on a phone, `2` from **MD**, `3` from **LG**, and `4` from **XL**.

## Good to know

- **Carousel** has two styles of its own. **Items per slide** is a number from `1` to `12` that sets how many slides are visible at once, by giving each slide a share of `100 / number` percent of the width. **Items align** is **Left**, **Center**, **Right**, or **Justify**, and it aligns the content of each slide.
- Use different **Items per slide** at different screen sizes by adding variants, for example `1` on a phone and `3` from **MD**.
- Auto play keeps moving whether or not the visitor is still reading. Keep **Navigation** on so visitors can move through at their own pace.
- Choose **Below slides** when overlaid navigation would cover text or a button on a slide.
- **[Repeatable](/docs/website/pages/repeatable)** is set on the slide block in **Inspect**, not on the Carousel. The **Array** field is an expression that returns a list, such as `media` from **Instagram media**.
- **Carousel posts** on Instagram media only chooses how album slides expand. It is not this Carousel block.

## Styles

**Carousel** uses the shared style list. These are the ones you will reach for most:

- [Width](/docs/website/styles/width)
- [Max Width](/docs/website/styles/max-width)
- [Gap](/docs/website/styles/gap)
- [Padding](/docs/website/styles/padding)

It also has **Items per slide** and **Items align**, described above.

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Repeatable](/docs/website/pages/repeatable)
- [Lightbox](/docs/website/blocks/lightbox)
- [Browser carousel](/docs/website/blocks/browser-carousel)
- [Grid Container](/docs/website/blocks/grid-container)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
