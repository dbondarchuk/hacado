---
description: How the footer builder differs from the page builder - which blocks are available, what the panels show, and how to put your business details in with placeholders.
---

# Footer builder

The footer builder is the page builder, with a smaller set of tools. If you know how to build a page, you already know how to build a footer. Read **[Page builder](/docs/website/pages/builder)** for the toolbar and the canvas. This page covers what is different.

![The Default Footer in the footer builder, with the Name field, toolbar, canvas, and the Styles and Inspect tabs](/img/website/footers-editor.png)

## What is the same

- The toolbar. Undo, redo, move, clone, copy, paste, preview widths, **Preview**, full screen, and **Avo**.
- Dragging blocks onto the canvas, and selecting them.
- **Inspect**. Every block keeps its own fields, **[Basic properties](/docs/website/pages/basic-properties)**, **[Repeatable](/docs/website/pages/repeatable)**, and **[Styles](/docs/website/styles)**.
- **Templates**, which are ready-made sections.
- **Document structure**, the outline of the footer.

For **Avo**, see **[Avo](/docs/avo)**.

## What is different

| | A page | A footer |
| --- | --- | --- |
| **Top of the screen** | **Title** and **URL** | Only **Name** |
| **Left sidebar** | **Layout** and **Page elements** tabs. **Blocks**, **Templates**, **Layouts**, and **Document structure** | **Blocks**, **Templates**, and **Document structure** |
| **Right panel** | **Styles**, **Inspect**, and **Settings** | **Styles** and **Inspect** |
| **Block groups** | **Objects**, **Buttons**, **Text**, **Layout**, **Booking**, **Content**, **Navigation**, and **Marketing** | **Objects**, **Buttons**, **Text**, **Layout**, **Content**, and **Marketing** |

A footer is not a page, so it has no address, no publishing, and no search text. It also has no **Layouts**, because those replace a whole page body, and no **Page elements**, because popups, sticky banners, and above-header content belong to a page.

![The Blocks section of the footer builder, with Search blocks, Objects, Buttons, and Text, and Templates and Document structure below](/img/website/footers-blocks-sidebar.png)

## Blocks you can use in a footer

Every block in the footer's **Blocks** list works the same way as on a page. See **[Page blocks](/docs/website/blocks)** for each one.

These page blocks are not available in a footer:

- **[Page Hero](/docs/website/blocks/page-hero)**.
- The six **Booking** blocks: the booking form, the modify appointment form, and the booking confirmation, each in **Simple** and **Modern**.
- **[Redirect](/docs/website/blocks/redirect)**.
- **[Popup](/docs/website/blocks/popup)** and **[Sticky banner](/docs/website/blocks/sticky-banner)**.
- Every block that an app adds. See **[Blocks from apps](/docs/website/blocks/blocks-from-apps)**.

Each block's own page says whether it works in a footer.

## Show your business details

A footer usually repeats details about your business. Instead of typing them, put a placeholder in the text. A placeholder is a name in double curly braces. When the page is shown, Hacado replaces it with the real value from your business details in **Settings**. If your address or phone number changes, you update it once in **Settings**, and every footer follows.

| Placeholder | It shows |
| --- | --- |
| `{{general.name}}` | Your business name. |
| `{{general.phone}}` | Your business phone number. |
| `{{general.email}}` | Your business email. |
| `{{general.address.formatted}}` | Your business address. |
| `{{now.year}}` | The current year, so that a line like **© 2026 Your Business** stays up to date. |

Type a placeholder into a **Heading**, **Text**, or other text block. The canvas shows it as you typed it. Click **Preview** to see the real value, and use **View context** to see every placeholder a footer can use. The full list, with dates and examples, is on **[Placeholders](/docs/website/placeholders)**.

To check the result, open a page that uses the footer, with **View website**.

### Good to know

- The **Default Footer** in the picture above is a good model. It has a **Contact us** heading, your phone, email, and address, a few links, a copyright line with the year, and a social icon.
- Keep a footer short on a phone. Long rows of links wrap onto many lines. Preview a narrow width before you save.
- Footers cannot hold booking forms. Put those on the page itself.

## Related

- [Footers](/docs/website/footers)
- [Placeholders](/docs/website/placeholders)
- [Page builder](/docs/website/pages/builder)
- [Page blocks](/docs/website/blocks)
- [Page settings](/docs/website/pages/settings)
