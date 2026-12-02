---
description: Layout recipes for page blocks, including centered columns, rows that wrap, grids, sticky headers, text on a photo, equal-width columns, and layouts that stack on phones.
---

# Layout recipes

The layout styles describe how a block arranges its children and how it sits on the page. The recipes here are the ones most pages need. Each says which block gets which style, because that is where most mistakes happen.

The idea to keep in mind: **a parent decides how its children are arranged**. **[Display](/docs/website/styles/display)**, **[Flex Direction](/docs/website/styles/flex-direction)**, **[Gap](/docs/website/styles/gap)**, and **[Justify Content](/docs/website/styles/justify-content)** go on the parent. A few styles, such as **[Flex Basis](/docs/website/styles/flex-basis)** and **[Align Self](/docs/website/styles/align-self)**, go on the child.

## Center a column of content

For text, a form, or any block that should not run the full width.

1. Select the block.
2. Add **[Max Width](/docs/website/styles/max-width)** and set `40rem` for text, or `70rem` for a whole section.
3. Add **[Margin](/docs/website/styles/margin)** and set **Left** and **Right** to **Auto**.

A block with a maximum width and automatic side margins sits in the middle, and on a phone it simply takes the full width.

## Put items in a row, with space between them

1. Select the parent.
2. Add **Display** and choose **Flex**.
3. Add **Gap** of `1rem`.
4. Add **Justify Content** to place them: **Space Between** to push the first and last to the edges, **Center** to group them in the middle.
5. Add **Align Items** and choose **Center** to line up items of different heights.

### Good to know

- **Flex Direction** is **Row** by default, so you do not need to set it for a row.
- If the row is too wide for a phone, see the recipe that stacks it below.

## A row of cards that wraps

Three cards on a computer, two on a tablet, one on a phone, with no breakpoints.

1. Select the parent. Add **Display** **Flex**, **Flex Wrap** **Wrap**, and **Gap** `1.5rem`.
2. Select each card. Add **Flex Basis** of about `30`, and **Flex Grow** `1`.

Each card wants a third of the row. When three no longer fit, the last one moves to the next line, and **Flex Grow** lets the cards on that line stretch to fill it. For two per row use `45`, and for four use `22`. Leave a few percent for the **Gap**.

## A grid that fits itself

1. Select the parent. Add **Display** **Grid**.
2. Add **Grid Template Columns**, and type `repeat(auto-fit, minmax(250px, 1fr))`.
3. Add **Gap** `1.5rem`.

It makes as many columns as fit, each at least 250 pixels wide, and shares the rest equally. On a phone it is one column. Raise `250px` for fewer, wider columns.

For a fixed number of columns, use `repeat(3, 1fr)`. For a sidebar and a main area, use `250px 1fr`.

## A layout that stacks on phones

Two columns on a computer, one under the other on a phone.

1. Select the parent. Add **Display** **Flex**, and **Gap** `2rem`.
2. Add **Flex Direction** **Column**.
3. Add a second variant of **Flex Direction** with **Row**. Click **Any size** on it and tick **MD**.

The base is the phone version, a column. From **MD** (768 px) up, the row variant wins, because later variants win. Give the two children **Flex Basis** `50` so they share the row.

## Make cards the same height

Items in a row are already as tall as the tallest one, because **Align Items** is **Stretch** by default. If one card is shorter, the cause is usually an **Align Items** set to **Center** or **Flex Start** on the parent. Set it back to **Stretch**.

To push a button to the bottom of each card, make the card **Display** **Flex** with **Flex Direction** **Column**, then give the content above the button **Flex Grow** `1`.

## A sticky header

1. Select the header.
2. Add **Position** and choose **Sticky**.
3. Add **Inset** and set **Top** to `0`.
4. Add **Z-Index** `50`, so the header stays above content that scrolls underneath.
5. Give the header a **Background Color**, so the content does not show through.

### Good to know

- A sticky block sticks inside the block that holds it. If it stops sticking too early, the parent is too short.
- A parent with **Overflow** set to anything but **Visible** breaks sticky positioning for the blocks inside.

## Text on top of a picture

1. Select the block that holds both. Add **Position** **Relative**.
2. Select the picture. Add **Position** **Absolute**, **Inset** `0` on all four sides, and **Width** and **Height** `100%`. Set **Object Fit** to **Cover** on an **Image**.
3. Select the text block. Add **Position** **Relative**, so it paints above the picture, and a **Z-Index** `1`.
4. Add a **Background Color** with transparency on the text block, or a darker photo, so the text can be read.

If the block is a hero with a photo background, it is simpler to use a **Background Image** and padding, with no absolute positioning. See **[Polished design](/docs/website/guides/polished-design)**.

## Full-height hero

1. Select the hero.
2. Add **Min Height** and set `80vh`, which is 80% of the window height.
3. Add **Display** **Flex**, **Flex Direction** **Column**, and **Justify Content** **Center** to center the content vertically.

Use **Min Height** and not **Height**. Then the hero grows if its content is taller than the window, instead of overflowing.

## Fix: nothing moves

If a layout style does nothing, work through this list:

- **Justify Content**, **Align Items**, and **Gap** need **Display** **Flex** or **Grid** on the **parent**.
- **Inset** needs **Position** that is not **Static**.
- **Z-Index** needs a **Position** that is not **Static**, or a flex or grid child.
- **Flex Basis** and **Flex Grow** go on the **child**.
- A later variant may override an earlier one. Check the list in **Inspect** and the **Generated CSS**.

## Related

- [Display](/docs/website/styles/display)
- [Grid Template Columns](/docs/website/styles/grid-template-columns)
- [Position](/docs/website/styles/position)
- [Polished design](/docs/website/guides/polished-design)
- [How styles work](/docs/website/pages/styles)
