---
description: Use the page builder canvas, toolbar, blocks list, and the Styles, Inspect, and Settings tabs.
---

# Page builder

Open a page from **Pages**. The title and the URL sit above the canvas. **View page** opens the public page.

![Home page open in the builder, with the title, URL, toolbar, and canvas](/img/website/page-editor.png)

**Home** keeps the URL `home`. That field is locked. On any other page, changing the URL can break links you have already shared.

**Save** writes the page. **Discard** throws away edits since the last save. Unsaved changes stay until you do one of those.

## Toolbar

The bar under the title is the builder toolbar.

With no block selected, move, copy, and delete stay off. Select a block and they apply to that block:

| Control | What it does |
| --- | --- |
| Undo and redo | Step backward or forward. |
| Move up and move down | Change the order of the selected block among its siblings. |
| Move out | Lift the block out of its parent. |
| Clone | Copy the selected block. |
| Copy and paste | Copy a block and paste it. |

A text block also shows its own formatting on the toolbar, such as the heading level, size, and alignment.

On the right of the toolbar: preview widths, **Preview**, full screen, animation, **Avo**, the blocks panel, and the right-hand panel. **View context**, the button with curly braces, lists the placeholders you can type into text. See **[Placeholders](/docs/website/placeholders)**. **Avo** can draft or rewrite the selected block. See **[Avo](/docs/avo)**.

## Canvas

The center is the page. Click a block to select it. A selected heading shows handles around the text.

The page body is often a **Fluid Layout**. While that layout is selected, the canvas explains the grid:

- Hold Ctrl while dragging to drop into blocks inside the layout. Release Ctrl to place on the grid.
- Arrow keys move 1 cell. Shift and the arrow keys move 2. Alt turns snap off while you move or rotate.

## Left side

The left sidebar has two tabs. **Layout** is the page body. **Page elements** contains popups, sticky banners, and above-header content for this page only.

![The Blocks section of the left sidebar, with Search blocks, the Objects and Buttons groups, and Templates, Layouts, and Document structure below](/img/website/blocks-sidebar.png)

On **Layout**, four sections stack under the tabs:

- **Blocks** lists what you can add. **Search blocks...** filters it. The groups are **Objects**, **Buttons**, **Text**, **Layout**, **Booking**, **Content**, **Navigation**, and **Marketing**. Drag a block onto the canvas.
- **Templates** are ready-made sections. Drag one onto the page.
- **Layouts** give you a complete page body. Select one to open a dialog where you can choose its options before applying it. If the page already has content, the layout replaces that content; the header and footer stay. See **[Headers](/docs/website/headers)** and **[Footers](/docs/website/footers)**.
- **Document structure** is the outline. Use it to select a block that is hard to click, including **Layout**.

Some blocks only fit inside another block. **Accordion Item** only goes inside an **Accordion**. **Feature item** only goes inside a **Features showcase**. Popup, sticky banner, and above-header content are added from **Page elements**, not from the block list.

Every step, with a picture of each control, is in **[Working with blocks](/docs/website/blocks/working-with-blocks)**. Each block's own fields are under **[Page blocks](/docs/website/blocks)**.

## Right side

Three tabs:

| Tab | What it is |
| --- | --- |
| **Styles** | Shortcuts for the selected **Layout**: **Background Color**, **Font Family**, **Text Color**, and **Full width**. |
| **Inspect** | The selected block's own fields, **Basic Properties**, **Repeatable**, and its styles. |
| **Settings** | The page itself: header, footer, publishing, and search. See **[Page settings](/docs/settings)**. |

![Layout selected, with Background Color, Font Family, Text Color, and Full width](/img/website/layout-styles.png)

**Full width** lets the page run edge to edge. Turn it off to keep the body in a centered column.

If you applied a layout with **Use template colors and fonts** turned on, the **Template styles** card appears at the top of **Styles**. Use **Include header and footer** to choose whether those colors and fonts apply to them on this page. Click **Use business styles** to remove the template colors and fonts from the page. The page content stays in place, and the business's website-wide settings do not change. Use **Undo** to restore the template styles, or **Discard** to return to the last saved version. Individual colors and fonts set directly on blocks or in the header remain as configured.

![Template styles card with the Include header and footer switch and Use business styles button](/img/website/layout-template-styles.png)

Select a block on the canvas and open **Inspect** to change that block. See **[How styles work](./styles)**, **[Basic properties](./basic-properties)**, and **[Repeatable](./repeatable)**.

## Related

- [Working with pages](/docs/website/pages)
- [Page blocks](/docs/website/blocks)
- [Placeholders](/docs/website/placeholders)
- [Repeatable](/docs/website/pages/repeatable)
- [Styles](/docs/website/styles)
