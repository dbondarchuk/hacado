---
description: Add styles to a block, limit them by screen size or state, and read the CSS they write.
---

# How styles work

Select a block and open **Inspect**. Under the block's own fields, styles are grouped:

**Background**, **Border**, **Effects**, **Layout**, **Spacing**, **Typography**, **Miscellaneous**.

A number on a group is how many styles in that group are already set. **Typography 9** means nine typography styles are on this block.

![Inspect for a button, with the style groups Background, Border, Effects, Layout, Spacing, Typography, and Miscellaneous, and Generated CSS](/img/website/style-groups-inspect.png)

**Search styles...** filters the list. **Copy styles** copies the styles on this block. **Paste styles** applies the ones the next block can use. Paste stays off until you have copied styles, and it skips styles the target block does not support.

Each style is its own page under **[Styles](/docs/website/styles)**. A block page lists the styles that block supports.

## Add a style

1. Select the block and open **Inspect**.
2. Click **+** on the group that holds the style, for example **Effects**.
3. Pick the style from the list. Type in **Search styles...** to narrow it. Styles the block already uses are not listed again.

![The Effects list, with Animation, Backdrop Filter, Box Shadow, Cursor, Opacity, Pointer Events, and User Select](/img/website/add-style-menu.png)

The style appears under its group with its default value. Click its name to open or close its settings.

## Variants

A style can have more than one value. A value together with the screen sizes and states it applies to is a **variant**. The first variant, with no size and no state, is **Base**: it applies at every size, in the normal state.

To add another value for the same style, click **+** on the style's own row. The new variant starts at the style's default value, with no size and no state, so set its size, its state, and its value. The copy icon on a variant (**Clone variant**) makes a copy of that variant right below it, which is quicker when you only want to change one setting. The bin deletes it.

Each variant row has two buttons: one for sizes, which reads **Any size** until you choose one, and one for states, which reads **State: default** until you choose one. The grip and the up and down arrows on a row reorder the variants. Variants are written in the order you see them, so when two variants apply at once, the one lower in the list wins.

**Breakpoints** limit a variant to a screen size. Open the sizes button and tick one or more of them. Several can be ticked at once, and the button then reads, for example, **2 Breakpoints**.

![The Breakpoints list, with SM, Max SM, MD, Max MD, LG, Max LG, XL, Max XL, 2XL, and Max 2XL](/img/website/breakpoints-picker.png)

The choices are:

| Label | When it applies | About how many pixels |
| --- | --- | --- |
| **SM (≥40rem)** | At least 40rem wide | 640px and wider |
| **Max SM (<40rem)** | Narrower than 40rem | Narrower than 640px |
| **MD (≥48rem)** | At least 48rem wide | 768px and wider |
| **Max MD (<48rem)** | Narrower than 48rem | Narrower than 768px |
| **LG (≥64rem)** | At least 64rem wide | 1024px and wider |
| **Max LG (<64rem)** | Narrower than 64rem | Narrower than 1024px |
| **XL (≥80rem)** | At least 80rem wide | 1280px and wider |
| **Max XL (<80rem)** | Narrower than 80rem | Narrower than 1280px |
| **2XL (≥96rem)** | At least 96rem wide | 1536px and wider |
| **Max 2XL (<96rem)** | Narrower than 96rem | Narrower than 1536px |

Leave breakpoints empty and the label reads **Any size**.

### What rem means

**rem** is a unit of length based on the text size of the page. One rem is the size of the root text on the page. In a browser with its standard text size, that is 16 pixels, so 40rem is 640 pixels and 1.5rem is 24 pixels. The pixel figures in the table assume that 16-pixel base. If a visitor changes the text size in their browser, the rem breakpoints move with it, and the pixel figures move too.

Breakpoints are about the width of the visitor's window, not the size of the block. A common pattern is to set the normal value for a phone, then add an **MD** or **LG** variant for a tablet or a computer.

## States

A state limits a variant to an interaction, or to where the block sits on the screen. **Default** is the normal state. Any other state only applies while that state is true.

Open the states button on a variant. **Add New State** has two lists: whose state to watch (**Self**, **Parent**, or **Child selector**, described below), and the state itself. Click **Add**. The state shows under **Selected States**, and the variant is now labeled with it, for example `:hover`. Click the **x** on a selected state to remove it. A variant can hold more than one state.

![The state popover, with :hover selected, and Self and Hover ready to add](/img/website/state-popover-selected.png)

The list of states is **Default**, **Hover**, **Focus**, **Focus Within**, **Active**, **Disabled**, **Before (::before)**, **After (::after)**, **In View**, **Not In View**, and **First Time In View**.

**Interaction states** react to what the visitor does:

- **Hover** applies while the pointer is over the block. A phone has no pointer, so use hover for effects a phone visitor does not need.
- **Focus** applies while the block has keyboard focus, for example after the visitor tabs to it.
- **Focus Within** applies while the block, or something inside it, has keyboard focus. Use it on a wrapper that holds a form field.
- **Active** applies while the visitor is pressing the block, between the press and the release.
- **Disabled** applies to a form control, such as a button, that is turned off and cannot be used.

**Pseudo-element states** style a small decoration that is not a real part of the block:

- **Before (::before)** places the decoration before the block's content.
- **After (::after)** places it after the content.

Nothing shows until the **Content** style is set on the same variant. Type `""` for an empty decoration, quotes included.

**Scroll states** react to where the block is on the screen. The block counts as on screen once at least 10% of it is visible:

- **In View** applies while the block is on screen. It stops applying when the block scrolls away.
- **Not In View** applies while the block is off screen.
- **First Time In View** applies the first time the block scrolls onto the screen, and keeps applying after that. Use it for an entrance effect that should play once.

### Which block the state watches

Each variant has a target. The target decides whose state counts.

- **Self** is this block. It is the default.
- **Parent** is a block above this one. Pick how far up: **Parent**, **Grandparent**, **Great-grandparent**, then **4th Parent** up to **10th Parent**. **Parent** is the block that directly contains this one, **Grandparent** is the block that contains that one, and so on. Each level is one block, not one HTML tag, so a plain wrapper tag does not count.

  For example, a **Button** inside a **Container**: set the button's variant to **Parent**, level **Parent**, and state **Hover**. The button then changes when the visitor points at the container.

- **Child selector** is an element inside this block that you name with a CSS selector. Pick **Child selector** and type the selector into the field. Write it the way a stylesheet does: `.price` for a class, `#book-now` for an id. The selector only matches elements inside this block. If nothing matches, the variant changes nothing.

  Two choices appear after you type a selector:

  - **Block state** applies the variant to the matched elements while this block is in the state. With **Hover** and `.price`, the price changes when the pointer is anywhere over the block.
  - **Selector state** applies the variant to the matched element only when that element is in the state. With **Hover** and `.price`, the price changes only when the pointer is over the price itself.

  If you need a name you control, add a class under **CSS Classes** in **[Basic properties](./basic-properties)** on the child block, then use that class as the selector.

## Expressions

A variant can compute its value, or any part of it, from data. Click the **fx** button (**Use expressions**) next to the style's name. The usual control stays: its value is the fallback. Under it, each part of the style gets its own **Expression** box:

- A style with one value, such as **Height** or **Display**, gets one box for the whole value.
- **Box shadow** gets **X**, **Y**, **Blur**, **Spread**, **Color**, and **Inset**. **Transform** gets each function and each of its values.
- **Padding**, **Margin**, **Inset**, and **Object position** have an **fx** button on each side or axis inside the control itself. Click it next to **Top**, for example, to compute only the top.

Leave a box empty to keep the value from the control. Each box says what it takes, for example `a length like "16rem" (px, rem, %, vh, vw) or one of "auto", "inherit"…` or `a number from 0 to 100`. Click **fx** next to the style's name again to remove every expression.

An expression reads the data the block can see, such as the current item of a **[Repeatable](./repeatable)** block, or of a **[Loop Container](/docs/website/blocks/loop-container)**, and its position. It is written like a small JavaScript formula. See **[Using logic expressions](/docs/how-to-guides/templates/logic-expressions)** for everything an expression can use.

| Style and part | Expression | Result |
| --- | --- | --- |
| **Height** | `mediaIndex % 2 === 0 ? "16rem" : "12rem"` | 16rem for even items, 12rem for odd ones |
| **Display** | `media.isVideo ? "none" : "block"` | Hides the block for videos |
| **Padding**, top | `` `${serviceIndex * 2}rem` `` | 2rem, 4rem, 6rem… down the list |
| **Object position**, X | `mediaIndex % 2 === 0 ? 20 : 80` | Shows the left or right part of the photo, alternating |
| **Box shadow**, blur | `mediaIndex * 4` | A softer shadow on each next item |
| **Height** | `` `${randomInt(12, 24, media.id)}rem` `` | A mixed-height gallery that stays the same on every load ([varied values](/docs/how-to-guides/templates/logic-expressions#varied-values)) |

The result has to be a value that part could take from its normal control. For sizes, write a number with a unit as text, such as `"12rem"` or `"50%"`; a plain number means pixels. For a choice, write the option, such as `"flex"`. For a part that is a number, such as **Object position** X, write the number. If a result does not fit, or the expression fails, that part keeps the value from the control.

Under each box, the builder shows what it gives, for example `Gives 16rem`, and the resulting CSS, for example `Result: height: 16rem;`. When the expression uses a loop item, the result shows on the canvas instead, because the item only exists inside the loop.

Good to know:

- Breakpoints and states work the same as for a fixed value.
- While data is still loading, for example an Instagram feed, the block shows the values from the control.
- **Custom CSS** and **Content** take text as typed and have no **fx** button.

## Generated CSS

**Generated CSS** is the CSS those styles become. Open it at the bottom of **Inspect**. This is the same information the published page uses. It is there so you can check a value, not so you have to write CSS.

![Generated CSS for the home page heading, including padding, alignment, weight, and font](/img/website/generated-css.png)

Here is the CSS for that heading:

```css
font-size: 1.62rem;
overflow-wrap: break-word;
word-break: break-word;
color: hsl(0 0% 100%);
letter-spacing: 0.02rem;
line-height: 1;
@media (min-width: 48rem) {
  font-size: 2.61rem;
}
@media (min-width: 64rem) {
  font-size: 4.5rem;
}
```

`48rem` is **MD**, about 768 pixels. `64rem` is **LG**, about 1024 pixels. The larger font sizes are variants of **Font Size**, not a second style.

Each style page shows the declaration that style writes. **Custom CSS** is the exception: whatever you type is copied through as-is.

## Related

- [Basic properties](./basic-properties)
- [Styles](/docs/website/styles)
- [Styling guides](/docs/website/guides)
- [Using logic expressions](/docs/how-to-guides/templates/logic-expressions)
- [Page builder](./builder)
