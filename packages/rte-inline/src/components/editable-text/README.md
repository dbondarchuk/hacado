# Editable text

`EditableText` owns the editable surface and uses the controller for its state.
DOM parsing, selection tracking, editing commands, and responsive toolbar layout
live in separate modules so they can be changed independently.

Toolbar features are built by the modules in `toolbar-plugins/`. Each feature
returns a group of keyed controls using the shared `ToolbarPluginContext`.
Register a feature in `toolbar-plugins/index.ts` and define its visibility and
control order in `../../lib/toolbar-feature-layout.ts`. The same layout policy drives
the toolbar and overflow measurement, including inline and caret-only modes.
Controls that belong in the persistent More menu live in `more-options.tsx`.

The server-safe `@hacado/rte-inline/schema` entry point exports Zod schemas for
inline values (`inlineTextValueSchema`), body values (`richTextValueSchema`),
their blocks and runs, and shared formatting marks. Consumers can wrap these
schemas with their own compatibility rules for legacy stored values.

## Markdown

`EditableText` defaults to the existing `full` variant and structured `RichTextValue` API. The Markdown variant is multiline by default, accepts a Markdown string, and calls `onChange` with a Markdown string:

```tsx
<EditableText variant="markdown" value={markdown} onChange={setMarkdown} />
```

Use `markdownToBodyText(markdown)` and `bodyTextToMarkdown(value)` from `@hacado/rte-inline` or `@hacado/rte-inline/markdown` for conversion outside the editor. Use the `/markdown` entry point in server or Node code. The same functions are available on the client as `EditableText.fromMarkdown` and `EditableText.toMarkdown`.

Conversion supports CommonMark and GFM headings, paragraphs, inline marks, links, images, nested lists, task markers, quotes, fenced code blocks, dividers, and tables. A table without a header receives an empty Markdown header. Markdown does not represent every full-editor feature: styles such as fonts, colors, underline, alignment, image dimensions, merged cells, and cell borders are omitted when exporting. Image captions are retained as text after the image. Unsupported raw HTML and footnotes are converted to text where possible.

`MarkdownEditor` provides the same Markdown interface without specifying a variant:

```tsx
<MarkdownEditor value={markdown} onChange={setMarkdown} />
```

The Markdown variant hides controls for formatting that cannot be represented. Existing GFM tables can be edited as single-line cells; table layout controls and nested block types are unavailable in that variant. Pasting Markdown parses it into editor content. Pasting rich HTML converts the supported structure and formatting, discarding unsupported markup; Markdown variant paste is restricted to the Markdown-representable subset.

## Email appearance

Use `<EditableText multiline appearance="email" />` for email editing and
`<BodyTextReader appearance="email" value={value} colors={colors} />` for
email previews and serialized email. The shared email appearance uses matching
typography, resolves theme colors, and renders email-safe markup without image
zoom or other interactive controls. Import `BodyTextReader` from
`@hacado/rte-inline/body-reader` in server-side email rendering to avoid loading
the unrelated inline text renderer.
