---
description: Every style a page block can use, grouped the way Inspect groups them.
---

# Styles

A style changes how a block looks. Select the block, open **Inspect**, and add the style from its group. **[How styles work](/docs/website/pages/styles)** covers variants, breakpoints, states, and **Generated CSS**.

The number on a group in **Inspect** is how many of its styles are already set.

Most blocks can use every style below except **Object Fit** and **Object Position** (only **Image**), **Fill** (only **Icon** and **Rating Stars**), and **Background Video** (only **Container**, **Page Hero**, **Inline Container**, **Grid Container**, and **Fluid Layout**). **Page Layout**, **Conditional Container**, **Lightbox**, and **Redirect** have no styles. Each style page says when to use it, how, what you can set, and the CSS it writes.

Looking for a result instead of a setting? **[Styling guides](/docs/website/guides)** build hover effects, animations, a polished design, and common layouts out of these styles.

## Typography

| Style | What it changes |
| --- | --- |
| [Text Color](./styles/color) | Sets the color of the text in the block. |
| [Font Family](./styles/font-family) | Sets the typeface. |
| [Font Size](./styles/font-size) | Sets how large the text is. |
| [Font Style](./styles/font-style) | Sets italic or oblique text. |
| [Font Weight](./styles/font-weight) | Sets how heavy the text is. |
| [Letter Spacing](./styles/letter-spacing) | Sets the space between letters. |
| [Word Spacing](./styles/word-spacing) | Sets the space between words. |
| [Line Height](./styles/line-height) | Sets the height of each line. |
| [Text Alignment](./styles/text-align) | Sets how lines of text sit in the block. |
| [Text Decoration](./styles/text-decoration) | Adds a line on the text. |
| [Text Transform](./styles/text-transform) | Changes the case of the text without editing the words. |
| [Text Overflow](./styles/text-overflow) | Sets what happens when a single line does not fit. |
| [Text Shadow](./styles/text-shadow) | Draws a shadow behind the text. |
| [White Space](./styles/white-space) | Sets whether text wraps, and whether spaces and line breaks in the text are kept. |
| [Word Break](./styles/word-break) | Sets where a long word is allowed to break. |
| [Overflow Wrap](./styles/overflow-wrap) | Sets whether a long word can break to stay inside the block. |

## Layout

| Style | What it changes |
| --- | --- |
| [Display](./styles/display) | Sets the kind of box the block is. |
| [Width](./styles/width) | Sets how wide the block is. |
| [Min Width](./styles/min-width) | Sets the narrowest the block can get. |
| [Max Width](./styles/max-width) | Sets the widest the block can get. |
| [Height](./styles/height) | Sets how tall the block is. |
| [Min Height](./styles/min-height) | Sets the shortest the block can get. |
| [Max Height](./styles/max-height) | Sets the tallest the block can get. |
| [Position](./styles/position) | Sets how the block is placed. |
| [Inset](./styles/inset) | Sets the offset from the top, right, bottom, and left. |
| [Aspect Ratio](./styles/aspect-ratio) | Sets the shape of the box, such as a square or a wide frame. |
| [Flex Direction](./styles/flex-direction) | Sets whether flex children sit in a row or a column. |
| [Flex Wrap](./styles/flex-wrap) | Sets whether flex children wrap onto another line. |
| [Justify Content](./styles/justify-content) | Sets how children are packed along the row or column. |
| [Justify Items](./styles/justify-items) | Sets how grid children align horizontally inside their cells. |
| [Justify Self](./styles/justify-self) | Sets how this one block aligns horizontally inside its grid cell. |
| [Align Items](./styles/align-items) | Sets how children align on the cross axis. |
| [Align Self](./styles/align-self) | Sets how this one block aligns inside its flex or grid parent. |
| [Align Content](./styles/align-content) | Sets how extra space is shared between wrapped lines. |
| [Order](./styles/order) | Sets the order of this block among its flex or grid siblings, without moving it in the document structure. |
| [Flex Grow](./styles/flex-grow) | Sets how much of the free space this flex child takes. |
| [Flex Shrink](./styles/flex-shrink) | Sets how much this flex child shrinks when space runs out. |
| [Grid Template Columns](./styles/grid-template-columns) | Sets the columns of a grid. |
| [Grid Template Rows](./styles/grid-template-rows) | Sets the rows of a grid. |
| [Grid Auto Flow](./styles/grid-auto-flow) | Sets whether new grid children fill by row or by column. |
| [Grid Column Start](./styles/grid-column-start) | Sets the vertical grid line where this block starts. |
| [Grid Column End](./styles/grid-column-end) | Sets the vertical grid line where this block ends. |
| [Grid Row Start](./styles/grid-row-start) | Sets the horizontal grid line where this block starts. |
| [Grid Row End](./styles/grid-row-end) | Sets the horizontal grid line where this block ends. |
| [Vertical Align](./styles/vertical-align) | Sets how an inline block sits against the text line next to it. |
| [Object Fit](./styles/object-fit) | Sets how an image fills its box. |
| [Object Position](./styles/object-position) | Sets which part of an image stays visible when **Object Fit** crops it. |
| [Fill](./styles/fill) | Sets the fill color of an icon. |
| [Hide](./styles/hide) | Hides the block. |
| [Z-Index](./styles/z-index) | Sets which block paints on top when two overlap. |
| [Overflow](./styles/overflow) | Sets what happens to content that does not fit the box. |

## Spacing

| Style | What it changes |
| --- | --- |
| [Gap](./styles/gap) | Sets the space between children. |
| [Margin](./styles/margin) | Sets the space outside the block. |
| [Padding](./styles/padding) | Sets the space inside the block, around its content. |

## Background

| Style | What it changes |
| --- | --- |
| [Background Color](./styles/background-color) | Sets the background color of the block. |
| [Background Color Opacity](./styles/background-color-opacity) | Sets how solid the background color is. |
| [Background Image](./styles/background-image) | Sets an image behind the content. |
| [Background Position](./styles/background-position) | Sets where the background image sits. |
| [Background Size](./styles/background-size) | Sets how large the background image is. |
| [Background Repeat](./styles/background-repeat) | Sets whether the background image tiles. |
| [Background Blend Mode](./styles/background-blend-mode) | Sets how the background image mixes with the background color. |
| [Background Clip](./styles/background-clip) | Sets how far the background paints. |
| [Background Video](./styles/background-video) | Plays a video behind the content. |

## Border

| Style | What it changes |
| --- | --- |
| [Border Width](./styles/border-width) | Sets the thickness of the border. |
| [Border Style](./styles/border-style) | Sets the line style of the border. |
| [Border Color](./styles/border-color) | Sets the color of the border. |
| [Border Radius](./styles/border-radius) | Rounds the corners. |

## Effects

| Style | What it changes |
| --- | --- |
| [Flex Basis](./styles/flex-basis) | Sets the starting size of a flex child before it grows or shrinks. |
| [Opacity](./styles/opacity) | Sets how see-through the whole block is, including its text. |
| [Box Shadow](./styles/box-shadow) | Draws a shadow around the box. |
| [Cursor](./styles/cursor) | Sets the pointer shown when someone hovers the block. |
| [Pointer Events](./styles/pointer-events) | Sets whether the block receives clicks. |
| [User Select](./styles/user-select) | Sets whether a visitor can select the text. |
| [Zoom](./styles/zoom) | Scales the block with CSS zoom. |
| [Transform](./styles/transform) | Moves, scales, rotates, or skews the block. |
| [Transform Origin](./styles/transform-origin) | Sets the point **Transform** rotates and scales around. |
| [Transition](./styles/transition) | Animates a change, such as a hover color. |
| [Animation](./styles/animation) | Runs a keyframe animation. |
| [Filter](./styles/filter) | Applies a visual filter to the block. |
| [Backdrop Filter](./styles/backdrop-filter) | Applies a filter to what is behind the block, not to the block itself. |

## Miscellaneous

| Style | What it changes |
| --- | --- |
| [Content](./styles/content) | Sets the CSS content of a **Before** or **After** variant. |
| [Custom CSS](./styles/custom-css) | Writes CSS declarations you type yourself. |

## Related

- [How styles work](/docs/website/pages/styles)
- [Page blocks](/docs/website/blocks)
