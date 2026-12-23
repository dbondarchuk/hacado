export type TextMark = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  code?: boolean;
  strikethrough?: boolean;
  superscript?: boolean;
  subscript?: boolean;
  color?: string;
  backgroundColor?: string;
  fontSize?: number | "inherit";
  fontFamily?: string | "inherit";
  fontWeight?: number | "inherit";
  letterSpacing?: "tight" | "normal" | "wide" | "inherit";
  textTransform?: "uppercase" | "lowercase" | "capitalize" | "none" | "inherit";
  lineHeight?: number | "inherit";
};

export type TextNode = {
  text: string;
  marks?: TextMark;
};

export type Block = {
  type: "paragraph";
  content: TextNode[];
};

export type InlineRichTextValue = Block[];
export type { RichTextValue } from "./body-text";

export type DisabledFeatures = Array<
  keyof TextMark | "clearFormat" | "undo" | "redo"
>;

export type VariableData = {
  [key: string]: string | number | VariableData;
};
