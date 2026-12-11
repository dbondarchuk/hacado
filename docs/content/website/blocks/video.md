---
description: Video block. A video file from your assets.
---

# Video

**Video** plays a video file that you upload. For a video that lives on YouTube, use **YouTube Video**.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Video URL** | The video file. Pick one from your [assets](/docs/website/assets/picker) or upload one. |
| **Poster Image URL** | The picture shown before the video plays. |
| **Preload** | How much the browser may download before play: **None**, **Metadata**, or **Auto**. |
| **Show Controls** | Shows the play button, volume, and timeline. |
| **Autoplay** | Starts the video by itself, when the browser allows it. |
| **Loop** | Starts again when it ends. |
| **Muted** | Starts with the sound off. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Size** | **Small**, **Medium**, **Large**, **Full Width**, or **Wide (16:9)**. |
| **Alignment** | **Standard** or **Center**. |
| **Playback** | **Standard**, **Autoplay**, **Loop**, or **Background**. |
| **Audio** | **With Sound** or **Muted**. |

## What a new block looks like

- A placeholder video, controls on, autoplay off, loop off, sound on, and **Metadata** preload.

## Good to know

- Browsers rarely start a video with sound by itself. For **Autoplay**, also turn on **Muted**.
- Choose **Background** playback for a silent video that loops with no controls. For a whole section, use **[Background Video](/docs/website/styles/background-video)** instead.
- Big files make a slow page. Keep the file small and set **Preload** to **Metadata**.

## Styles

**Video** uses the shared style list. These are the ones you will reach for most:

- [Width](/docs/website/styles/width)
- [Max Width](/docs/website/styles/max-width)
- [Aspect Ratio](/docs/website/styles/aspect-ratio)
- [Border Radius](/docs/website/styles/border-radius)
- [Box Shadow](/docs/website/styles/box-shadow)
- [Margin](/docs/website/styles/margin)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [YouTube Video](/docs/website/blocks/youtube-video)
- [Image](/docs/website/blocks/image)
- [Media](/docs/website/blocks/media)
- [Page Hero](/docs/website/blocks/page-hero)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
