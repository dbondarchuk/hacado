---
description: Button block. A button that goes to a page or opens a popup.
---

# Button

**Button** is something to press. It can send the visitor to another page or address, or it can open or close a popup or banner on the same page. Its label is inline content, so it can hold text and icons.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Type** | **Link** or **Action**. A **Link** goes somewhere. An **Action** does something on this page. |
| **URL** | For a **Link**. A page of your site, or an address. The default is `/`, the home page. |
| **Target** | For a **Link**. **Current tab** or **New tab**. |
| **Action** | For an **Action**. **Open modal** or **Close modal**. |
| **Modal** | For **Open modal** and **Close modal**. The popup or banner from this page's **Page elements**. It lists each by its type and its **ID**. For **Close modal**, **Current modal** closes whichever one the button is in. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

![The options for Button](/img/website/button-type-options.png)

### Quick Settings

The short list at the top of **Inspect**.

| Setting | Choices |
| --- | --- |
| **Variant** | **Primary**, **Secondary**, **Outline**, **Outline destructive**, **Destructive**, **Muted**, **Ghost**, **Ghost destructive**, or **Link**. |
| **Width** | **Auto** or **Full width**. |
| **Size** | **X-Small**, **Small**, **Medium**, or **Large**. |

## What a new block looks like

- A link to `/`, in the current tab, with the label **Button**.
- Your **Primary** color with its matching text color, `0.75rem` by `1.5rem` of padding, and a slightly brighter look on hover, focus, and press, with a `0.3s` transition.

## Good to know

- To open a popup, first add the popup in **Page elements** and give it an **ID**. Then choose it in **Modal**. See **[Working with blocks](/docs/website/blocks/working-with-blocks)**.
- Do not nest a **Text** block in a button. The label is **Inline text**.
- A button that looks like a link is still a button to a screen reader. For a plain text link, use **Link**.

## Styles

**Button** uses the shared style list. These are the ones you will reach for most:

- [Background Color](/docs/website/styles/background-color)
- [Text Color](/docs/website/styles/color)
- [Padding](/docs/website/styles/padding)
- [Border Radius](/docs/website/styles/border-radius)
- [Border Width](/docs/website/styles/border-width)
- [Font Size](/docs/website/styles/font-size)
- [Font Weight](/docs/website/styles/font-weight)
- [Transition](/docs/website/styles/transition)
- [Filter](/docs/website/styles/filter)
- [Box Shadow](/docs/website/styles/box-shadow)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Link](/docs/website/blocks/link)
- [Popup](/docs/website/blocks/popup)
- [Sticky banner](/docs/website/blocks/sticky-banner)
- [Inline text](/docs/website/blocks/inline-text)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
