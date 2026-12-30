---
description: Find, add, select, move, copy, and delete blocks in the page builder, and set up popups, banners, and above-header content from the Page elements tab.
---

# Working with blocks

A page is a stack of blocks. A heading is a block. A button is a block. A container that holds a heading and a button is a block too. This page covers the everyday moves: finding a block, adding it, selecting it, changing it, moving it, and removing it.

Each block's own fields are on its page under **[Page blocks](/docs/website/blocks)**.

## Before you start

- Open a page from **Pages** so the builder is on screen. See **[Page builder](/docs/website/pages/builder)**.
- If the left side is empty, click the blocks panel icon on the right end of the toolbar. Its tooltip is **Toggle blocks panel**.

## The left sidebar

The left sidebar has two tabs: **Layout** and **Page elements**.

**Layout** is the page itself. Under the tabs are four collapsible sections: **Blocks**, **Templates**, **Layouts**, and **Document structure**. Opening one closes the others, so you only see one list at a time.

![The Blocks section with Objects and Buttons, and the other three sections collapsed below](/img/website/blocks-sidebar.png)

**Page elements** is for popups, sticky banners, and above-header content that belong to this page. It is covered [further down](#page-elements).

## Find a block

**Blocks** lists every block you can drop on the page, in eight groups: **Objects**, **Buttons**, **Text**, **Layout**, **Booking**, **Content**, **Navigation**, and **Marketing**. Scroll to move between groups.

![The Layout group, from Spacer down to Accordion](/img/website/blocks-sidebar-layout-group.png)

Type in **Search blocks...** to narrow the list. The search looks at the block name and its group, so `button` finds both **Button** and **Link**, which sit in the **Buttons** group.

![Search blocks with "button" typed in, showing Button and Link](/img/website/blocks-search.png)

Click the **x** in the search box to clear it. If nothing matches, the list says **No blocks found matching your search**.

A few blocks are not in the list on purpose:

- **Popup**, **Sticky banner**, and **Above-header content** are added from **Page elements**.
- **Accordion Item** and **Feature item** only make sense inside an **Accordion** and a **Features showcase**. Add the parent first, then add the item inside it.
- **Fluid Layout** only goes inside the page's **Layout** block.

## Add a block

1. Open **Blocks**.
2. Press and hold the dots on the right of the block card.
3. Drag the block onto the canvas.
4. Release over the place you want it.

The block lands inside whatever block you release over. Release over a **Container** to put the block inside the container. Release between two blocks to put it between them.

On a **Fluid Layout**, the canvas shows a **Fluid layout hint** with two rules:

- A plain drop places the block on the grid.
- Hold Ctrl while you drag to drop the block into a block that already sits inside the layout, such as a container. Release Ctrl to go back to placing it on the grid.

Cloning is often faster than adding from the list. If a page already has a button that looks right, select it and clone it. See [Copy, clone, and delete](#copy-clone-and-delete).

## Start from a template or a layout

Not every page has to start from a single block.

### Templates

**Templates** are ready-made sections, such as a section intro or a stat cell. Each card shows a small preview.

![Templates, with Section intro and Stat cell under Marketing](/img/website/templates-sidebar.png)

1. Open **Templates**.
2. Drag a card onto the page, the same way you drag a block.
3. Edit the pieces. A template is a group of normal blocks, so you can select and change each one.

### Layouts

**Layouts** are complete page bodies made from editable blocks. Applying one replaces any existing page body. The header and footer content stays.

![Layouts, with Bench Salon home and booking pages](/img/website/layouts-sidebar.png)

1. Open **Layouts**.
2. Click the layout you want.
3. In the dialog, choose a service if the layout is for a service page. The list contains services available in your booking catalog. A matching service may already be selected; you can choose another. If the list is empty, add a service under **Settings → Appointments → Services and packages** before applying the layout. See **[Services and packages](/docs/settings/appointments-services-and-packages)**.
4. To use the layout's suggested colors and fonts, turn on **Use template colors and fonts**. Leave it off to use your business styles. When it is on, you can also turn on **Include header and footer** to use those colors and fonts there on this page. Other pages and your business settings stay unchanged.
5. Click **Apply layout** on an empty page, or **Replace content** on a page that already has content.

On an empty page, the dialog offers **Apply layout**:

![Apply this layout dialog with the template colors and fonts switch turned off](/img/website/apply-layout.png)

On a page with content, it asks you to confirm the replacement:

![Replace content dialog with template colors and fonts enabled and the header and footer option turned off](/img/website/replace-layout.png)

A service layout also includes a service selector in the same dialog:

![Replace content dialog with a service selected and template styles enabled for the header and footer](/img/website/replace-layout-service.png)

The layout uses your business and service details where available. The blocks, images, and text can be edited after it is applied. Review any sample images and replace them with your own where appropriate.

Click **Cancel** to leave the page as it was. Nothing changes until you apply or replace the layout. The change is unsaved until you click **Save**, so **Undo** or **Discard** can take you back.

To change whether template styles include the header and footer, open the page's **Styles** tab and use **Include header and footer**. To remove the template colors and fonts without replacing the content, click **Use business styles** in the same card. Individual styles set directly on blocks stay in place. See **[Page builder](/docs/website/pages/builder#right-side)**.

## Select a block

You change a block by selecting it first. There are three ways.

### Click it on the canvas

Click the block. A blue outline and a small bar above it show what you selected. The bar is a trail of parent blocks, for example **Layout / Fluid Layout / Button**. Click a name in the trail to select that parent instead.

### Use Document structure

**Document structure** is the page as an outline. It shows every block, indented under the block it sits in.

![Document structure, with Layout at the top and Fluid Layout, Heading, Text, and Button nested under it](/img/website/document-structure.png)

1. Open **Document structure**.
2. Click a block in the outline.

Use this when a block is hard to click: it is hidden behind another one, it is very small, or it is a parent that is completely covered by its children. The outline also has **Search blocks...**, so you can type a block name to find it.

### Start at the top

Click **Layout** at the top of the outline to select the whole page body. The **Styles** tab then shows page-wide colors, the font, and **Full width**.

## What you see on a selected block

Once a block is selected, the **Inspect** tab on the right shows its fields.

![A selected button, with the drag handle, clone, delete, and the layout handles around it](/img/website/block-selected-handles.png)

The picture shows a block inside a **Fluid Layout**. Handles sit on the left and around the box:

| Handle | What it does |
| --- | --- |
| Large grip | **Move on grid.** Drag to place the block on the layout's grid. |
| Small grip | **Drag to move or drop into another block.** Drag it onto a container or another block to move it there. |
| Arrow up | **Move out of fluid layout.** Lifts the block out of the layout, up a level. |
| Copy | **Clone.** Adds a copy. |
| Red bin | **Delete.** |
| Four small squares | **Bring forward**, **Send backward**, **Bring to front**, and **Send to back**. Use them when blocks overlap. |
| Round dot above the box | **Rotate.** Hold Alt to turn off snapping. |
| Blue squares on the edges | Drag to resize. |

Two more handles appear only when they apply. **Reset position to default** shows after you have moved the block off its automatic spot. **Reset rotation** shows after you have rotated it.

A block outside a **Fluid Layout** has a plainer set: a drag handle on the left, and in the bar above, move up, move down, move out, clone, and delete. On a narrow block, the bar folds some of these into a small menu.

## The toolbar

The toolbar above the canvas does the same jobs for whatever is selected.

![The toolbar: undo and redo, move up, move down, move out, copy and paste, clone, delete, then the selected block's own controls](/img/website/block-toolbar-button.png)

Read it from the left:

| Control | What it does |
| --- | --- |
| Undo, redo | Step back or forward. |
| Move up, move down | Change the block's order among the blocks next to it. |
| Move out | **Move out of parent (insert after parent).** Lifts the block out of its container and puts it right after that container. |
| Copy, paste | **Copy selected block**, then **Paste block** to drop it somewhere else. |
| Clone | **Clone selected block.** Puts a copy right next to the original. |
| Delete | **Delete selected block.** |
| Everything after that | Controls for the selected block itself. A button shows color, width, spacing, border, alignment, font, and so on. A heading shows its level, size, and alignment. |

With no block selected, move, copy, clone, and delete are grayed out. **Move out** is grayed out for a block that already sits at the top of the page.

### Keyboard shortcuts

| Keys | What they do |
| --- | --- |
| Ctrl+Z | Undo. On a Mac, use Cmd+Z. |
| Ctrl+Shift+Z | Redo. On a Mac, use Cmd+Shift+Z. |
| Ctrl+Up arrow | Move the selected block up. On a Mac, use Option+Up arrow. |
| Ctrl+Down arrow | Move the selected block down. On a Mac, use Option+Down arrow. |
| Ctrl+Delete | Delete the selected block. On a Mac, use Option+Delete. |

Inside a **Fluid Layout**, the arrow keys move the block one grid cell, and Shift with an arrow moves it two. Hold Alt to move without snapping.

## Change a block

With a block selected, open **Inspect** on the right.

1. The fields at the top belong to the block, for example **Type** and **URL** on a **Button**.
2. **Basic Properties** holds **ID** and **CSS Classes**. See **[Basic properties](/docs/website/pages/basic-properties)**.
3. **Repeatable** repeats this block once for each item in a list. See **[Repeatable](/docs/website/pages/repeatable)**.
4. **Quick Settings** is a short list of the most-used styles.
5. Below that are the style groups: **Background**, **Border**, **Effects**, **Layout**, **Spacing**, **Typography**, and **Miscellaneous**. A number next to a group shows how many styles you have set there. See **[How styles work](/docs/website/pages/styles)**.
6. **Generated CSS** shows what your settings turn into.

The **Button** is a good example of a block with real fields. **Type** has two choices:

![The Type menu on a button, with Link and Action](/img/website/button-type-options.png)

- **Link** sends the visitor to an address. You set **URL** and **Target**.
- **Action** runs something on the page. **Action** then offers **Open modal** and **Close modal**.

![The Action menu on a button, with Open modal and Close modal](/img/website/button-action-options.png)

## Copy, clone, and delete

- **Clone** puts a copy right next to the original. Use it for repeated pieces such as cards and buttons.
- **Copy** and **Paste** move a block somewhere else. Select the block, click copy, select the place you want it, and click paste.
- **Delete** removes the block and everything inside it. If you delete too much, click undo or **Discard**.

## Page elements

Popups, sticky banners, and above-header content sit outside the page body, so they do not live in the **Layout** tab. They have their own tab, **Page elements**, and they belong to this page only.

![The Page elements tab, empty, with Add page element](/img/website/page-elements-tab.png)

### Add one

1. Click the **Page elements** tab.
2. Click **Add page element**.
3. Choose **Popup**, **Sticky banner**, or **Above-header content**.

![The Add page element menu, with Popup, Sticky banner, and Above-header content](/img/website/add-page-element-menu.png)

For **Above-header content**, turn on **Allow content above header** on the header this page uses. See **[Header style](/docs/website/headers/style)** and **[Above-header content](/docs/website/blocks/above-header)**. If the switch is off, the builder shows a warning with a **Header settings** link.

![The warning that Allow content above header is off, with a Header settings link](/img/website/above-header-header-warning.png)

The builder opens the new modal in its own editor. A **Back to page** link at the top of the canvas returns you to the page. The modal's blocks are normal blocks, so you edit them as described above.

![A new popup open in the editor, showing a title, a subtitle, a short message, and a Got it button](/img/website/popup-editor.png)

### Choose when it shows

Select the **Popup** block, and open **Inspect**.

![Popup Inspect, with Show, Overlay, Hide close button, and ID](/img/website/popup-inspect.png)

**Show** has three choices:

![The Show menu, with Always, One time, and On click](/img/website/popup-show-options.png)

| Choice | What happens |
| --- | --- |
| **Always** | The popup opens every time the page loads. |
| **One time** | The popup opens on the first visit, and not again after the visitor closes it. |
| **On click** | The popup stays closed until a button opens it. |

**Overlay** is **Blur** or **Default**, the backdrop behind the popup. **Hide close button** removes the **x**, so the visitor needs a button inside the popup to close it.

### Name it, and open it with a button

Give the modal an **ID** under **Basic Properties**, for example `welcome-offer`. The ID shows on its row in **Page elements**, next to **On click**, **Always**, or **One time**. Other page elements show the ID the same way.

![A Page elements row with Above-header content and the ID spring-sessions](/img/website/page-elements-row.png)

Then point a button at it. Select the **Button**, set **Type** to **Action**, **Action** to **Open modal**, and pick the modal in **Modal**. The list shows the modal's type and ID.

![The Modal list on a button, showing Popup welcome-offer](/img/website/button-modal-picker.png)

The full steps, and what happens when you rename an ID, are in **[Basic properties](/docs/website/pages/basic-properties)**.

### Edit and delete

Each row has a **...** menu with **Edit** and **Delete**.

![The row menu, with Edit and Delete](/img/website/modals-row-menu.png)

**Edit** opens the modal in the editor again. **Delete** removes it. A button that pointed at it stops working until you pick another modal.

## Save your work

Edits stay in the builder until you save. A bar at the bottom appears after your first change.

![The Unsaved bar, with Discard and Save](/img/website/unsaved-bar.png)

- **Save** publishes your edits to the page.
- **Discard** throws away everything since the last save.

### Good to know

- Undo and redo work on each step you take, so you can try an edit and step back.
- Clicking a card in **Layouts** opens a dialog. Click **Cancel** if you do not want to apply it.
- A popup set to **Always** opens on every visit, which can annoy people. Use **One time** for an offer you only want to show once.

## Troubleshooting

**You cannot select a block by clicking it.** Open **Document structure** and click it there. This works for hidden, covered, or tiny blocks.

**Move out is grayed out.** The block is already at the top level of the page. There is no parent to lift it out of.

**A button's Modal list is empty.** The page has no modals yet. Add one in **Page elements**, then pick it in the button.

## Related

- [All blocks](/docs/website/blocks)
- [Page builder](/docs/website/pages/builder)
- [Basic properties](/docs/website/pages/basic-properties)
- [Repeatable](/docs/website/pages/repeatable)
- [How styles work](/docs/website/pages/styles)
- [Above-header content](/docs/website/blocks/above-header)
