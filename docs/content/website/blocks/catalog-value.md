---
description: Catalog value block. A live value from a service, add-on, team member, or package.
---

# Catalog value

**Catalog value** shows one value from your catalog, such as the name of a service, its price, or the phone number of a team member. It stays in step with the catalog, so when you change a price, the page shows the new price.

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Type** | Where the value comes from: **Service**, **Add-on**, **Team member**, or **Package**. **Package** is only in the list if your plan includes packages. Changing the type clears the item and goes back to **Name**. |
| **Item** | The service, add-on, team member, or package to read from. It shows the picker for the type you chose. |
| **Property** | Which value to show. **Service** and **Add-on**: **Name**, **Description**, **Price**, **Duration**. **Team member**: **Name**, **Job title**, **Bio**, **Email**, **Phone**. **Package**: **Name**, **Description**, **Price**. |
| **Strip included formatting** | Only for a **Description** or **Bio**. Removes bold, italic, and other formatting and shows plain text. |
| **Always show cents** | Only for **Price**. Shows the cents even when they are `00`. |
| **Show currency** | Only for **Price**. Includes the currency sign. |
| **Duration format** | Only for **Duration**. **Duration**, **Hours**, **Minutes**, or **Hours and minutes**. |
| **Duration length** | Only for **Duration**. **Long**, **Medium**, or **Short**, for how much of the unit names are written out. |
| **ID** | See **[Basic properties](/docs/website/pages/basic-properties)**. |
| **CSS Classes** | See **[Basic properties](/docs/website/pages/basic-properties)**. |

## What a new block looks like

- **Service**, **Name**, no item chosen. **Hours and minutes** and **Medium** for durations.

## Good to know

- A block with no item chosen shows a placeholder, **Select an item**. Choose the item first.
- Use it in a heading's inline content, or in a **Text** line, for a price or a duration that you do not want to retype.
- Dates and times are shown in the language and currency set for your site.

## Styles

**Catalog value** uses the shared style list. These are the ones you will reach for most:

- [Text Color](/docs/website/styles/color)
- [Font Size](/docs/website/styles/font-size)
- [Font Weight](/docs/website/styles/font-weight)
- [Text Alignment](/docs/website/styles/text-align)

Every style is listed under **[Styles](/docs/website/styles)**. See **[How styles work](/docs/website/pages/styles)** for breakpoints and states.

## Related

- [Heading](/docs/website/blocks/heading)
- [Text](/docs/website/blocks/text)
- [Repeatable](/docs/website/pages/repeatable)
- [Loop Container](/docs/website/blocks/loop-container)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
