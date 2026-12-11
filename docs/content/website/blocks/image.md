---
description: Image block. A picture.
---

# Image

**Image** shows a picture from your assets. It scales down on small screens, and it can link somewhere when clicked. Inside a **Lightbox**, clicking it opens a larger view.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Image URL** | The picture. Pick one from your [assets](/docs/website/assets/picker) or upload a new one. The same picker is in the block toolbar. |
| **Alt text** | A short description for screen readers and search engines. |
| **Click through URL** | Where the visitor goes when they click the picture. Leave it empty for no link. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Size** | **Small**, **Medium**, **Large**, **Full Width**, or **Avatar**. |
| **Fit** | **Cover**, **Contain**, **Fill**, or **None**. How the picture fills its box. |
| **Position** | **Center**, **Top**, **Bottom**, **Left**, **Right**, **Top Left**, **Top Right**, **Bottom Left**, or **Bottom Right**. Which part stays in view when the picture is cropped. |
| **Alignment** | **Standard** or **Center**. |

## What a new block looks like

- A placeholder picture, `400x200`, with the alt text **Sample image**.
- It fills its box with **Cover**, centered, and is never wider than its container.

## Good to know

- Always write alt text, unless the picture is only decoration.
- **Image** also offers **[Object Fit](/docs/website/styles/object-fit)** and **[Object Position](/docs/website/styles/object-position)**. Quick Settings **Fit** and **Position** set those.
- For an avatar, choose **Avatar** and give the image a **[Border Radius](/docs/website/styles/border-radius)** of `50%`.

## Styles

**Image** uses the shared style list. These are the ones you will reach for most:

- [Width](/docs/website/styles/width)
- [Max Width](/docs/website/styles/max-width)
- [Height](/docs/website/styles/height)
- [Aspect Ratio](/docs/website/styles/aspect-ratio)
- [Border Radius](/docs/website/styles/border-radius)
- [Box Shadow](/docs/website/styles/box-shadow)
- [Margin](/docs/website/styles/margin)

It also offers [Object Fit](/docs/website/styles/object-fit) and [Object Position](/docs/website/styles/object-position), which most blocks do not.

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Lightbox](/docs/website/blocks/lightbox)
- [Before/After Slider](/docs/website/blocks/before-after-slider)
- [Video](/docs/website/blocks/video)
- [Media](/docs/website/blocks/media)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
