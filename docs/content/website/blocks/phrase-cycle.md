---
description: Phrase cycle block. A phrase that swaps for the next one with an animation.
---

# Phrase cycle

**Phrase cycle** shows one phrase at a time and swaps it for the next with a short animation. Unlike **Typewriter text**, the phrase fades or slides rather than being typed.

## Where it goes

Anywhere inline content fits, such as inside a **Heading**.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Phrases** | The phrases it cycles through. Each has a text field, a grip to **Reorder**, and **Remove phrase**. **Add phrase** adds another. |
| **Enter animation** | How a phrase arrives: **Fade**, **Fade up**, **Fade down**, **Fade left**, or **Fade right**. |
| **Exit animation** | How a phrase leaves. The same choices. |
| **Enter duration** | How long the entrance takes, in milliseconds. |
| **Exit duration** | How long the exit takes, in milliseconds. |
| **Pause after phrase** | How long each phrase stays fully visible, in milliseconds. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

## What a new block looks like

- Three phrases: **independent studios**, **nail artists**, and **hair stylists**.
- **Fade up** in and out, `450` ms in, `400` ms out, and a `1600` ms pause.

## Good to know

- Use the same entrance and exit direction for a calm effect. An entrance of **Fade up** with an exit of **Fade down** looks like a slot machine.
- A pause under a second and a half is too quick to read. Give longer phrases a longer pause.

## Styles

**Phrase cycle** uses the shared style list. These are the ones you will reach for most:

- [Text Color](/docs/website/styles/color)
- [Font Size](/docs/website/styles/font-size)
- [Font Weight](/docs/website/styles/font-weight)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Typewriter text](/docs/website/blocks/typewriter-text)
- [Heading](/docs/website/blocks/heading)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
