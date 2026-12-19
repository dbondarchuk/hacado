---
description: "What Background Video does on a page block, when to use it, its values, and the CSS it writes."
---

# Background Video

**Background Video** plays a video behind the block's content.

**Background Video** is in the **Background** group in **Inspect**.

## When to use it

- Make a hero section feel alive with a short looping clip.
- Show your workspace or your work behind the heading.
- Add motion to a section without a photo slider.

## How to use it

1. Select a **Container**, **Page Hero**, **Inline Container**, **Grid Container**, or **Fluid Layout**, and open **Inspect**.
2. Open the **Background** group. If **Background Video** is not already present, click **+** to add it.
3. Open **Background Video** and choose the video file in **Video**.
4. Optionally choose a picture for **Poster image**. It can appear before the video plays or while it loads.

The video layer uses the base **Background Video** value. Other background styles, such as color or opacity, can have their own variants. See **[How styles work](/docs/website/pages/styles)**.

## What you can set

Two assets: **Video**, a video file from your assets, and **Poster image**, an image. There is no default video.

### Good to know

- Keep the clip short and small. A heavy video slows the page for visitors on a phone.
- Text over a moving background is hard to read. Add a tint with **[Background Color Opacity](/docs/website/styles/background-color-opacity)** or a gradient.
- The block is set to hide anything that sticks out, and its children are placed above the video. You do not need to arrange layers yourself.
- A poster image is what visitors see on a slow connection, so pick a good frame of the video.
- Background videos pause when the visitor's system requests reduced motion. A remote desktop session can also enable that preference.

## Generated CSS

Open **Generated CSS** in **Inspect** to see this for your block. A value like this is written:

```css
position: relative;
overflow: hidden;
isolation: isolate;
```

This is the CSS on the block. The video itself is drawn behind the content.

## Works on

**[Container](/docs/website/blocks/container)**, **[Page Hero](/docs/website/blocks/page-hero)**, **[Inline Container](/docs/website/blocks/inline-container)**, **[Grid Container](/docs/website/blocks/grid-container)**, and **[Fluid Layout](/docs/website/blocks/fluid-layout)**.

## Related

- [Background Image](/docs/website/styles/background-image)
- [Background Color Opacity](/docs/website/styles/background-color-opacity)
- [Object Fit](/docs/website/styles/object-fit)
- [Overflow](/docs/website/styles/overflow)
- [How styles work](/docs/website/pages/styles)
- [All styles](/docs/website/styles)
- [`<video>` element on MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/video)
