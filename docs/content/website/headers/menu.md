---
description: Add links, buttons, icons, spacers, and dropdown submenus to a header, and set how each one looks on a phone and on scroll.
---

# Header menu

The **Items** tab holds everything that sits next to your logo: links, a **Book** button, icons, and dropdown menus. The items show in the order you list them.

## The Items tab

Open a header, then click **Items**. The **Menu** card lists every item by its label.

![The Menu card with two items, Manage your appointment and Book](/img/website/headers-items-tab.png)

| Control | What it does |
| --- | --- |
| Handle on the left of an item | Drag it to change the order. |
| Item name | Click it to open the item and change its settings. |
| Red trash button | Removes the item. |
| **+** at the top right | Adds a new item at the end. |
| Arrows at the top right | **Expand all** or **Collapse all**. |

The preview above the tabs updates as you work. Click **Save** when you are done.

## Add an item

1. Click **+** on the **Menu** card.
2. Click the new item to open it. It starts as a **Link**.
3. Pick the type in **Item type**.
4. Fill in **Label**, and the address if the type has one.
5. Drag it into place.
6. Click **Save**.

### Item types

![The Item type list with Icon, Link, Button, Submenu, and Spacer](/img/website/headers-item-types.png)

| Type | Use it for |
| --- | --- |
| **Link** | A plain text link in the menu, such as **Services** or **Contact**. |
| **Button** | A button, such as **Book**. It can be solid, outlined, or a ghost button. |
| **Icon** | A single icon that links somewhere, such as a phone or a social icon. |
| **Submenu** | A label that opens a dropdown of more links. |
| **Spacer** | Empty space. It takes up all the room that is left, so the items after it move to the far side of the header. |

A **Spacer** has no settings. Put one between your links and your **Book** button to push the button to the right edge.

## Link and Button settings

Open an item to see its settings.

![The Book item, open, with Item type, Show on mobile header, Url, Label, Text color, and Variant](/img/website/headers-menu-item.png)

| Setting | What it does |
| --- | --- |
| **Url** | Where the item goes. Click **Select** to pick one of your pages, or type an address. Required. |
| **Label** | The words on the item. Required. |
| **Text color** | A color for this item. It overrides the header's **Text color**. |
| **Variant** | The look of the item. See below. |
| **Size** | How big the item is. A link can be none, extra small, small, medium, large, or extra large. A button has its own set of sizes. |
| **Text font** | **Default**, **Primary**, **Secondary**, or **Tertiary**, the fonts from your theme. |
| **Text size** | The size of the label. |
| **Text weight** | How bold the label is, from **Thin** to **Black**. |
| **Prefix Icon** and **Suffix Icon** | An icon before or after the label. |
| **Do not combine with defaults** and **Additional classes** | For advanced styling with extra CSS classes. Leave them empty unless you know you need them. |

**Variant** for a **Link**:

| Variant | Look |
| --- | --- |
| **None** | No underline. |
| **Default** and **Underline** | Underlined. |
| **Standalone** | No underline. |
| **Dashed** | A dashed underline. |

**Variant** for a **Button**:

| Variant | Look |
| --- | --- |
| **Default** and **Primary** | A solid button in your main colors. |
| **Secondary** | A solid button in your secondary colors. |
| **Destructive** | A red button, for warnings. |
| **Outline** | A button with a border and no fill. |
| **Ghost** | No border and no fill, until the visitor points at it. |
| **Link** | Looks like a link, and is underlined when the visitor points at it. |
| **Link underline** and **Link dashed** | Looks like a link, always underlined, solid or dashed. |

## Icon settings

An **Icon** item has **Url** and **Label**, which are required, and an **Icon** field where you choose the picture. **Text color** colors the icon. The advanced class fields work as they do for a link.

## Submenu settings

A **Submenu** has a **Label**, but no **Url**. Click it, and a dropdown of links opens.

| Setting | What it does |
| --- | --- |
| **Label** | The words that open the dropdown. Required. |
| **Hide chevron** | **Yes** hides the small arrow next to the label. |
| **Split into two columns** | **Yes** shows the links in the dropdown in two columns. |
| **Text color**, **Text font**, **Text size**, **Text weight**, **Prefix Icon**, **Suffix Icon** | The same as for a link. |

Under the settings, the **Sub Menu** card lists the links in the dropdown. Add them with **+**, drag to reorder, and open each one to set its **Url** and **Label**, the same way as for a link.

## Show an item on a phone

On a phone, the menu collapses into one button that opens a drawer. Every item is in the drawer.

To keep one item in the bar next to the menu button, such as **Book**, turn on **Show on mobile header** for it. Only one item can use it. Turning it on for another item turns it off for the first. The item still appears in the drawer too. Submenus and spacers cannot be pinned.

Click **Mobile** in the preview to check how it looks.

## Different looks on a phone and on scroll

At the bottom of each item are two more sections:

| Section | What it does |
| --- | --- |
| **Mobile appearance** | Settings that apply on a phone. Turn on **Use different label** to show other words on a phone. |
| **On scroll appearance** | Settings that apply after the visitor scrolls. It only appears when the header's position is **Sticky** or **Fixed**. |

Both have the same fields as the item itself, such as **Text color** and **Variant**. Leave a field empty to keep the main setting. See **[Header style](/docs/website/headers/style)** for the position.

### Good to know

- A link or button with no **Url**, or an item with no **Label**, stops you from saving. Fix it, or remove the item.
- A **Book** button is usually a **Button** with the **Primary** variant that points to your booking page.
- Keep a menu short. Use a **Submenu** to group the rest.
- Changes apply to every page that uses the header. See **[Headers](/docs/website/headers)**.

## Related

- [Headers](/docs/website/headers)
- [Header style](/docs/website/headers/style)
- [Beautiful headers](/docs/website/guides/beautiful-headers)
- [Page settings](/docs/website/pages/settings)
