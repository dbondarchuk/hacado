---
description: Page Hero block. A hero band at the top of a page.
---

# Page Hero

**Page Hero** is a wide band for the first thing a visitor sees: a big heading, a line of text, a button, and often a photo or a video behind them. It lays out its children like a container, and it can play a background video.

## Where it goes

Pages only, not footers.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

**Page Hero** has no fields of its own. It has three slots, each holding one block: the title, the subtitle, and the buttons. Its other settings are Quick Settings and styles.

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Padding** | **None**, **Small**, **Medium**, **Large**, **X-Large**. |
| **Gap** | The space between the children. |
| **Flex Direction** | **Row**, **Column**, **Row Reverse**, or **Column Reverse**. |
| **Flex Wrap** | **No Wrap**, **Wrap**, or **Wrap Reverse**. |
| **Justify Content** | **Start**, **Center**, **End**, **Space Between**, **Space Around**, or **Space Evenly**. |
| **Align Items** | **Start**, **Center**, **End**, **Stretch**, or **Baseline**. |

## What a new block looks like

- Three slots: a **Heading** title (**H1**, **Hello friend**), a **Heading** subtitle (**H2**, **Welcome to the page**), and a **Container** with one **Button**, **Click me**.
- A placeholder photo behind it, covered and centered, with a tint (**Background Color Opacity** `50` and an **Overlay** blend), `6vw` of padding, and everything centered in a column with a `2.5rem` gap.

## Good to know

- For a photo background, use **[Background Image](/docs/website/styles/background-image)** with **Cover**. For a moving one, use **[Background Video](/docs/website/styles/background-video)**.
- Give the hero a **[Min Height](/docs/website/styles/min-height)** such as `80vh` to make it fill most of the first screen.
- Check the text over the image on a phone. See **[Polished design](/docs/website/guides/polished-design)**.

## Styles

**Page Hero** uses the shared style list. These are the ones you will reach for most:

- [Background Image](/docs/website/styles/background-image)
- [Background Color](/docs/website/styles/background-color)
- [Min Height](/docs/website/styles/min-height)
- [Padding](/docs/website/styles/padding)
- [Display](/docs/website/styles/display)
- [Flex Direction](/docs/website/styles/flex-direction)
- [Justify Content](/docs/website/styles/justify-content)
- [Align Items](/docs/website/styles/align-items)

It also offers [Background Video](/docs/website/styles/background-video), which most blocks do not.

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Container](/docs/website/blocks/container)
- [Grid Container](/docs/website/blocks/grid-container)
- [Video](/docs/website/blocks/video)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
