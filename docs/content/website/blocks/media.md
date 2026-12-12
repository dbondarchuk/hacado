---
description: Media block. A picture or a video in one block, chosen by type.
---

# Media

**Media** shows either a picture or a video file. You pick which with **Type**. Use it when the same spot can hold either kind, such as a gallery card marked **[Repeatable](/docs/website/pages/repeatable)** where some items are photos and some are videos.

When you know the spot always holds a picture, use **[Image](/docs/website/blocks/image)**. When it always holds a video, use **[Video](/docs/website/blocks/video)**.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**. The fields change with **Type**.

| Field | What it changes |
| --- | --- |
| **Type** | **Photo**, **Video**, or **Custom**. **Custom** lets you type the type yourself, for example from a loop item. |
| **Custom type** | Only with **Custom**. Type `photo`, `video`, or a template expression such as `{{ media.type }}` when **Item name** is `media`. Anything other than `video` shows as a picture. |
| **Media URL** | The picture or video file. Pick one from your [assets](/docs/website/assets/picker) or upload one. The picker only offers files of the chosen type. |
| **Alt text** | Photo only. A short description for screen readers and search engines. |
| **Click through URL** | Photo only. Where the visitor goes when they click the picture. Leave it empty for no link. |
| **Poster Image URL** | Video only. The picture shown before the video plays. |
| **Preload** | Video only. How much the browser may download before play: **None**, **Metadata**, or **Auto**. |
| **Show Controls** | Video only. Shows the play button, volume, and timeline. |
| **Autoplay** | Video only. Starts the video by itself, when the browser allows it. |
| **Loop** | Video only. Starts again when it ends. |
| **Muted** | Video only. Starts with the sound off. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

With **Custom**, every field is shown, because the type is only known when the page is built. Fill in the photo fields and the video fields you need. Each item uses the ones for its type.

## Use it in a loop

**Media** is most useful when the card is **[Repeatable](/docs/website/pages/repeatable)**, so each item supplies its own file. Mark the card or the **Media** block **Repeatable**, then bind the fields to the **Item name**. With **Item name** `media`:

1. Select the card and open **Repeatable**.
2. Set **Array** to the list, such as `media`, and **Item name** to `media`.
3. Select **Media** and set **Type** to **Custom**.
4. In **Custom type**, type the item's type, such as `{{ media.type }}`.
5. In **Media URL**, type the item's file address, such as `{{ media.url }}`.
6. Set **Alt text** and **Poster Image URL** from the item the same way, if the items have them.

A page that already uses **[Loop Container](/docs/website/blocks/loop-container)** can keep that loop. The default loop name is `_item`, so the same fields are `{{ _item.type }}` and `{{ _item.url }}`.

Each item then shows as a picture or a video on its own.

## What a new block looks like

- **Type** is **Photo**, with a placeholder picture, `400x200`, and the alt text **Sample image**.
- It fills its box with **Cover**, centered, and is never wider than its container.
- If you switch to **Video**, it plays muted, on autoplay and loop, with no controls, and **Metadata** preload. That suits a short silent clip in a gallery. The **Video** block starts with controls and sound instead.

## Good to know

- Always write alt text for a picture, unless it is only decoration.
- A gallery card usually needs a fixed size so photos and videos line up. Give the block a **[Width](/docs/website/styles/width)** and a **[Height](/docs/website/styles/height)**, or an **[Aspect Ratio](/docs/website/styles/aspect-ratio)**, and keep **[Object Fit](/docs/website/styles/object-fit)** at **Cover**.
- Inside a **[Lightbox](/docs/website/blocks/lightbox)**, clicking a picture opens a larger view. Videos play in place.
- **Media** has no Quick Settings and no toolbar picker. Use **Inspect** for the file and **Styles** for the size.

## Styles

**Media** uses the shared style list. These are the ones you will reach for most:

- [Width](/docs/website/styles/width)
- [Max Width](/docs/website/styles/max-width)
- [Height](/docs/website/styles/height)
- [Aspect Ratio](/docs/website/styles/aspect-ratio)
- [Border Radius](/docs/website/styles/border-radius)
- [Box Shadow](/docs/website/styles/box-shadow)
- [Margin](/docs/website/styles/margin)

It also offers [Object Fit](/docs/website/styles/object-fit) and [Object Position](/docs/website/styles/object-position), which most blocks do not. They apply to pictures and videos alike.

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Image](/docs/website/blocks/image)
- [Video](/docs/website/blocks/video)
- [Repeatable](/docs/website/pages/repeatable)
- [Loop Container](/docs/website/blocks/loop-container)
- [Lightbox](/docs/website/blocks/lightbox)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
