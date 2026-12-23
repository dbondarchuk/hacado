# Rich text editor

`@hacado/rte` provides editable and read-only rich text for pages, blog posts,
emails, and short text fields. It supports structured text values and Markdown.

## Editing

Use `EditableText` for structured content. The default `full` variant accepts a
`RichTextValue`; use `multiline` for body content. Use `MarkdownEditor` when the
stored value is a Markdown string.

```tsx
import { EditableText, MarkdownEditor, type RichTextValue } from "@hacado/rte";

function Editors({
  body, setBody, markdown, setMarkdown,
}: {
  body: RichTextValue;
  setBody: (value: RichTextValue) => void;
  markdown: string;
  setMarkdown: (value: string) => void;
}) {
  return <>
    <EditableText multiline value={body} onChange={setBody} />
    <MarkdownEditor value={markdown} onChange={setMarkdown} />
  </>;
}
```

For email, set `appearance="email"` on the multiline editor and its reader.
The [editable text notes](src/components/editable-text/README.md) cover toolbar
extensions, Markdown limitations, paste behavior, and email appearance.

## Reading and conversion

Choose a focused entry point when editing controls are not needed:

| Entry point | Purpose |
| --- | --- |
| `@hacado/rte/reader` | `BodyTextReader`, `StaticText`, and text helpers for read-only views. |
| `@hacado/rte/body-reader` | `BodyTextReader` without the inline text renderer; useful for server-side email rendering. |
| `@hacado/rte/body-value` | Body value types, normalization, and plain-text helpers. |
| `@hacado/rte/markdown` | Markdown conversion and normalization; usable in server or Node code. |
| `@hacado/rte/schema` | Zod schemas for inline values, body values, blocks, and formatting marks. |
| `@hacado/rte/static` | Value types, plain-text helpers, and Markdown conversion without editor components. |
| `@hacado/rte/email-style` and `@hacado/rte/email-text-styles` | Shared email formatting helpers and styles. |

```tsx
import { BodyTextReader } from "@hacado/rte/reader";
import { markdownToBodyText } from "@hacado/rte/markdown";

const value = markdownToBodyText("# Hello\n\nWelcome **back**.");
const view = <BodyTextReader value={value} />;
```

Markdown supports CommonMark and GFM content, but cannot represent every
structured formatting option. Conversion to Markdown can therefore discard
formatting such as fonts, colors, alignment, image dimensions, and merged cells.

## Development

From the repository root, run `yarn workspace @hacado/rte test` for the editor's
tests, `yarn workspace @hacado/rte type-check` for TypeScript, and
`yarn workspace @hacado/rte lint` for linting.
