---
description: Typewriter text block. Text that types itself out, one phrase after another.
---

# Typewriter text

**Typewriter text** types a phrase one letter at a time, deletes it, and moves to the next. It suits the end of a headline, such as "We help you grow ..." followed by a changing phrase.

## Where it goes

Anywhere inline content fits, such as inside a **Heading**.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Phrases** | The lines it cycles through. Each phrase has a text field, a grip to **Reorder**, and **Remove phrase**. **Add phrase** adds another. |
| **Delay between characters (typing)** | How long it waits between typed letters, in milliseconds. |
| **Delay between characters (deleting)** | How long it waits between deleted letters, in milliseconds. |
| **Pause after phrase completes** | How long a finished phrase stays before it is deleted, in milliseconds. |
| **Show blinking cursor** | Shows a cursor at the end while it types. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

## What a new block looks like

- Three phrases: **what you love**, **your customers**, and **growing your business**.
- `100` ms typing, `50` ms deleting, a `2000` ms pause, and the cursor on.

## Good to know

- On the canvas, the block reads **Edit phrases in settings**. Edit the phrases in **Inspect**.
- Keep the phrases about the same length, so the line does not jump around as they change.
- A phrase that the visitor needs, such as a price, should not be here. It is only on screen for a moment.

## Styles

**Typewriter text** uses the shared style list. These are the ones you will reach for most:

- [Text Color](/docs/website/styles/color)
- [Font Size](/docs/website/styles/font-size)
- [Font Weight](/docs/website/styles/font-weight)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Phrase cycle](/docs/website/blocks/phrase-cycle)
- [Heading](/docs/website/blocks/heading)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
