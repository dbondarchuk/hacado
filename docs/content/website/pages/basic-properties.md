---
description: Set a block's ID and CSS classes from Basic Properties.
---

# Basic properties

Every block has **Basic Properties** on **Inspect**. Open the section. It is closed until you expand it.

![Basic Properties on a heading, with ID and CSS Classes](/img/website/inspect-basic.png)

| Field | What it does |
| --- | --- |
| **ID** | The HTML id of this block. Use it when a link on the same page should scroll to the block, when a style's child selector should find it, or when a button should open or close a popup or sticky banner. |
| **CSS Classes** | Class names added to the block. Separate classes with a space. |

**ID** has to be a CSS id. Start with a letter or an underscore. After that, use only letters, digits, hyphens, and underscores. Anything else shows **Use a CSS-safe ID (start with a letter or underscore; letters, digits, hyphens, underscores only)** and is not saved.

Leave both empty unless you need them. Visual changes belong in **[styles](./styles)**, not in a class name, unless you are pairing the class with **Custom CSS** or with a style that targets a selector.

## Open and close a popup with its ID

A **Popup** block and a **Sticky banner** block are modals. The ID you give one is the name a button uses to find it.

1. Select the **Popup** or **Sticky banner** block and set its **ID**, for example `welcome-offer`.
2. Select the **Button** block that should open or close it.
3. Set **Type** to **Action**.
4. Set **Action** to **Open modal** or **Close modal**.
5. In **Modal**, pick the popup or banner. The list shows each modal's type next to its ID.

A **Close modal** button left on **Current modal** closes the modal it sits in. Pick a named modal to close a different one.

Some things to know:

- **Show** on the popup controls when it appears. **On click** keeps it closed until a button opens it. **Always** opens it when the page loads. **One time** opens it on load until the visitor closes it, then does not open it again.
- If the ID is empty, the list shows an internal code for the modal instead of a name. The modal still works, but it is hard to tell apart from others.
- Renaming an ID breaks any button that opens or closes that modal. The button keeps pointing at the old name and does nothing until you pick the modal again. Renaming a popup set to **One time** also makes it show again for visitors who already closed it.

**Repeatable** is the next section on **Inspect**. Use it when this block should appear once for each item in a list. See **[Repeatable](./repeatable)**.

## Related

- [Repeatable](./repeatable)
- [How styles work](./styles)
- [Page builder](./builder)
