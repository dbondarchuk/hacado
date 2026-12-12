---
description: Write conditions, loop lists, and computed style values with Hacado's JavaScript-style expressions, and see exactly what they may use.
---

# Using logic expressions

Logic expressions decide and compute. They are short JavaScript-style formulas that read the same data as **[template expressions](./template-expressions)**, but they do not use braces, and they give back a value instead of text.

Five places use them:

| Where | What the expression gives back |
| --- | --- |
| Inside `{{ }}` in a text, an email, or a block's text (**[Logic inside braces](./template-expressions#logic-inside-braces)**) | The text to insert, or a yes/no or list for a `{{# }}` section |
| **Condition** of a **[Conditional Container](/docs/website/blocks/conditional-container)** or an email **[Conditional container](/docs/communications/templates/emails/blocks/conditional)** | Yes or no. Yes shows the first group of blocks. |
| **Array** of **[Repeatable](/docs/website/pages/repeatable)** on a page or footer block | A list. That block repeats once per item. |
| **Value** of a **[Loop Container](/docs/website/blocks/loop-container)** or an email **[Loop container](/docs/communications/templates/emails/blocks/loop)** | A list. The inner blocks repeat once per item. |
| A style set to **fx** (**[Expressions](/docs/website/pages/styles#expressions)**) | A value for that style or one of its parts, such as `"16rem"`, `"flex"`, or `20` for **Object position** X. |

In a Condition, a Repeatable **Array**, a loop **Value**, or a style, do not wrap the expression in `{{ }}`. Write `addons.length > 0`, not `{{addons.length}} > 0`. Braces are only for putting the result into text.

## Examples

Conditions:

| Expression | Yes when |
| --- | --- |
| `addons.length > 0` | There is at least one add-on |
| `member?.jobTitle` | The staff member has a job title |
| `service.name === "Demo service"` | The service name is exactly that text |
| `!canceled && !declined` | Not canceled and not declined |
| `payments.some(payment => payment.isDeposit)` | One of the payments is a deposit |

Lists:

| Expression | List |
| --- | --- |
| `addons` | Every add-on |
| `payments.filter(payment => payment.amount > 0)` | Payments with an amount |
| `addons.slice(0, 3)` | The first three add-ons |

Style values, inside a loop whose **Item name** is `media`:

| Expression | Value |
| --- | --- |
| `mediaIndex % 2 === 0 ? "16rem" : "12rem"` | 16rem for even items, 12rem for odd ones |
| `` `${mediaIndex * 2}rem` `` | 2rem, 4rem, 6rem… |
| `media.isVideo ? "none" : "block"` | Hides videos (on **Display**) |

## What an expression can use

Anything not listed here is not allowed, and the expression fails.

| What | Allowed |
| --- | --- |
| Values | Numbers (`12`, `1.5`), text in quotes (`"16rem"`, `'flex'`), `true`, `false`, `null`, `undefined`, lists (`[1, 2, 3]`) |
| Text with values inside | `` `${serviceIndex * 2}rem` `` |
| Fields | `media.type`, `media["type"]`, `payments[0]`, `addons.length`, `member?.jobTitle`, `photos?.[0]` |
| Math | `+` `-` `*` `/` `%` `**` |
| Comparisons | `===` `!==` `==` `!=` `<` `>` `<=` `>=` |
| Logic | `&&` (and), `\|\|` (or), `??` (fallback when empty), `!` (not), `condition ? yes : no` |
| Signs | `-value`, `+value` |
| Helpers | `Math.min`, `Math.max`, `Math.round`, `Math.floor`, `Math.ceil`, `Math.abs`, `Number(value)`, `String(value)`, `Boolean(value)` |
| Varied values | `random(seed)`, `randomInt(min, max, seed)`, `pick(list, seed)`. See [Varied values](#varied-values). |
| List methods | `filter`, `some`, `every`, `map`, `find`, `findIndex`, `includes`, `indexOf`, `join`, `slice`, `at`, `concat`, `flat` |
| Text methods | `toLowerCase`, `toUpperCase`, `trim`, `includes`, `startsWith`, `endsWith`, `slice`, `split`, `replace`, `padStart`, `padEnd`, `indexOf`, `at` |
| Number methods | `toFixed`, `toString` |
| Item tests | `item => item.price > 0`, only inside a list method, for example `payments.some(payment => payment.isDeposit)` |

Not allowed: assigning values (`=`, `++`), `new`, `this`, `typeof`, calling anything that is not in the lists above, reaching built-in objects (`constructor`, `prototype`, `__proto__`, `window`, `process`), and several statements separated by commas or semicolons.

### Limits

- An expression can be up to 1000 characters.
- Very complex expressions, or ones that do too much work (for example nested loops over long lists), stop with an error.
- `padStart` and `padEnd` accept a length of up to 1000.

## Varied values

To make items look different without a pattern, for example a gallery with mixed heights, use a seeded helper:

| Expression | Gives |
| --- | --- |
| `random(mediaIndex)` | A number from 0 up to, but not including, 1 |
| `` `${randomInt(12, 24, mediaIndex)}rem` `` | A height from 12rem to 24rem |
| `pick(["12rem", "16rem", "20rem"], media.id)` | One of the three sizes |

The last value, the seed, decides the result. The same seed always gives the same result, on the canvas, on the live page, and every time the page loads. That keeps the layout from jumping. A different seed gives a different result.

- Seed with the item's position, such as `mediaIndex`, when the look should follow the position in the list.
- Seed with something that belongs to the item, such as `media.id`, when each item should keep its look even if new items arrive or the order changes.
- Add text to get a different mix for another style on the same item, for example `random(media.id + "width")`.

There is no truly random helper. A value that changed on each load would differ between the server and the browser, and pages are cached.

## Missing data

A field that does not exist gives `undefined`, which counts as no. Reading a field of something that does not exist, such as `member.jobTitle` when there is no `member`, is an error. Use `member?.jobTitle`, or `member && member.jobTitle`, when that value is only sometimes there.

## If an expression fails

What happens depends on where it is:

- A **Condition** that fails counts as no, so the second group is shown.
- A loop **Value** that fails, or is not a list, shows **NOT ARRAY**.
- A style expression that fails, or gives a value that part cannot take, is ignored, and that part keeps the value from the style's control.
- An expression inside `{{ }}` that fails inserts nothing.

Check the spelling and capitalization of each field against **View context**, and compare the expression with the allowed list above.

## Related

- [Using template expressions](./template-expressions)
- [How styles work](/docs/website/pages/styles)
- [Repeatable](/docs/website/pages/repeatable)
- [Loop Container](/docs/website/blocks/loop-container)
- [Conditional Container](/docs/website/blocks/conditional-container)
