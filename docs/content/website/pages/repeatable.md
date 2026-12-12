---
description: Repeat a block once for each item in a list, using the Repeatable fields on Inspect.
---

# Repeatable

**Repeatable** draws a block once for every item in a list. Every block on a page or in a footer has it, on **Inspect**. Use it when the same card, photo, or row should appear for each item, such as each Instagram post.

The parent still lays the copies out. A **Grid Container** makes a grid of them. A **Carousel** makes each copy a slide. A **Lightbox** can open the pictures.

**Skip** and **Take** show only part of the list. Older pages that already use **[Loop Container](/docs/website/blocks/loop-container)** keep working.

## Before you start

- Open a page or a **[footer](/docs/website/footers/builder)**.
- Know the list you want. It can be a list the page already has, such as `media` inside **Instagram media**. Click **View context** to see the names. See **[Placeholders](/docs/website/placeholders)**.

## Turn Repeatable on

1. Select the block you want copied. For a gallery, that is the card, not the grid around it.
2. Open **Inspect**.
3. Open **Repeatable**. It sits under **Basic Properties**.

![Inspect with Repeatable closed, under Basic Properties](/img/website/inspect-repeatable-closed.png)

![Repeatable open, with empty Array, Item name, Skip, and Take fields](/img/website/inspect-repeatable-open.png)

4. In **Array**, type the list. Write the expression with no braces, for example `media`.
5. In **Item name**, type the name the block and its children will use for the current item, for example `post`.
6. Optional: set **Skip** or **Take** when you want only part of the list.

![Repeatable with Array set to media and Item name set to post](/img/website/inspect-repeatable-filled.png)

Leave **Array** empty to stop repeating. The block then appears once.

## Fields

| Field | What it does |
| --- | --- |
| **Array** | An expression that gives a list. It is required to repeat. Do not wrap it in `{{ }}`. See **[Using logic expressions](/docs/how-to-guides/templates/logic-expressions)**. |
| **Item name** | The name of the current item inside this block. If you leave it empty, it is `item`. It must be a valid name, such as `item`, `post`, or `service`. |
| **Skip** | How many items to skip from the beginning. Optional. A whole number, zero or more. |
| **Take** | The most items to show after **Skip**. Optional. A whole number, zero or more. |

![The Array field, with media typed in](/img/website/inspect-repeatable-array.png)

![The Item name field, with post typed in](/img/website/inspect-repeatable-item-name.png)

![Skip set to 1 and Take set to 3](/img/website/inspect-repeatable-skip-take.png)

## Read the current item

Inside a repeated block, the item is available under **Item name**. With `post`, a field of the item is `{{ post.caption }}`.

The block also gets the item's position, counting from 1. The name is the **Item name** followed by `Index`:

| Item name | Position |
| --- | --- |
| empty | `{{ itemIndex }}` |
| `post` | `{{ postIndex }}` |
| `service` | `{{ serviceIndex }}` |

A caption under a photo:

```
{{ postIndex }}. {{ post.caption }}
```

The position counts the items that are shown. With **Skip** `2`, the first item on the page is still `1`.

A style on the repeated block can use the item or its position with an **[expression](/docs/website/pages/styles#expressions)**. For a repeating height, open **Height**, click **fx**, and enter:

```
postIndex % 3 === 1 ? "20rem" : postIndex % 3 === 2 ? "14rem" : "17rem"
```

## Put copies in a layout

Repeat the block that should appear once per item. Then wrap those copies in the layout you want.

- A **[Grid Container](/docs/website/blocks/grid-container)** puts each copy in the grid.
- A **[Carousel](/docs/website/blocks/carousel)** turns each copy into a slide.
- A **[Lightbox](/docs/website/blocks/lightbox)** opens the pictures inside it.

**Instagram media** already provides `media`. Its templates mark the card **Repeatable**. See **[Instagram](/docs/apps/instagram)**.

### Good to know

- On the canvas you see every copy, so you can check the layout. The first copy is the one you edit. The later copies follow it.
- Write one card, not one copy of the card for each item. Repeatable makes the copies.
- Fill **Array** first. **Item name**, **Skip**, and **Take** are saved once **Array** has a value. If you leave **Item name** empty, the item is `item`.
- Use **Skip** and **Take** together to show a slice, such as the first three items, with **Take** `3`.
- **Item name** has to start with a letter, `_`, or `$`. After that, use letters, digits, `_`, or `$`. A space, a hyphen, or a name that starts with a number shows **Item name must be a valid variable name.**

![Item name 1post, with the message that it must be a valid variable name](/img/website/inspect-repeatable-invalid.png)

- The email builder does not have **Repeatable**. Emails still use the **[Loop container](/docs/communications/templates/emails/blocks/loop)**.

## If Repeatable does not work

- **The block disappears.** **Array** did not give a list. A heading with **Array** set to `media` disappeared, because that heading was not inside **Instagram media** and did not have that list. Put the **Repeatable** block inside the block that provides the list, and write the list name with no braces.
- **The item name is refused.** A name such as `1post` shows **Item name must be a valid variable name.** Use a name such as `post` or `item`.

## Related

- [Basic properties](./basic-properties)
- [How styles work](./styles)
- [Loop Container](/docs/website/blocks/loop-container)
- [Carousel](/docs/website/blocks/carousel)
- [Instagram](/docs/apps/instagram)
- [Placeholders](/docs/website/placeholders)
