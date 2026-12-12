---
description: Conditional Container block. One set of blocks or another, based on a condition.
---

# Conditional Container

**Conditional Container** shows one group of blocks when a condition is true, and another group when it is not. The canvas reads "If condition ... is correct, then" and "Otherwise".

## Where it goes

Anywhere on a page or in a footer.

## Fields

Select the block and open **Inspect**.

| Field | What it changes |
| --- | --- |
| **Condition** | A JavaScript-style expression ([what is allowed](/docs/how-to-guides/templates/logic-expressions)). If it is true, the first group is shown. If not, or if the expression fails, the second. Do not wrap it in `{{ }}`. |

This block has no **Basic Properties**.

## What a new block looks like

- An empty condition. With no condition, nothing is shown.

## Good to know

- The values you can use on a page include `page`, `general`, `brand`, `social`, `now`, `path`, `params`, and `searchParams`. A condition such as `searchParams.promo` shows a group only when the address ends with `?promo=...`.
- The **Otherwise** group is optional. Leave it empty to show nothing.
- It works the same as the **[Conditional container](/docs/communications/templates/emails/blocks/conditional)** in the email builder.

## Styles

**Conditional Container** has no styles panel. To change how its contents look, style the blocks inside it.

## Related

- [Repeatable](/docs/website/pages/repeatable)
- [Loop Container](/docs/website/blocks/loop-container)
- [Container](/docs/website/blocks/container)
- [All blocks](/docs/website/blocks)
- [Working with blocks](/docs/website/blocks/working-with-blocks)
