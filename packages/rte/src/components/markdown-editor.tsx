"use client";

import React from "react";
import { EditableText } from "./editable-text";
import type { EditableTextProps } from "./editable-text/use-editable-text-controller";

export type MarkdownEditorProps = Omit<
  Extract<EditableTextProps, { variant: "markdown" }>,
  "variant"
>;

export const MarkdownEditor = React.forwardRef<
  HTMLElement,
  MarkdownEditorProps
>(function MarkdownEditor(props, ref) {
  return <EditableText {...props} variant="markdown" ref={ref} />;
});
