import type { ElementContent, RootContent } from "hast";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import css from "highlight.js/lib/languages/css";
import dart from "highlight.js/lib/languages/dart";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import fsharp from "highlight.js/lib/languages/fsharp";
import go from "highlight.js/lib/languages/go";
import gradle from "highlight.js/lib/languages/gradle";
import groovy from "highlight.js/lib/languages/groovy";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import kotlin from "highlight.js/lib/languages/kotlin";
import lua from "highlight.js/lib/languages/lua";
import makefile from "highlight.js/lib/languages/makefile";
import markdown from "highlight.js/lib/languages/markdown";
import php from "highlight.js/lib/languages/php";
import powershell from "highlight.js/lib/languages/powershell";
import python from "highlight.js/lib/languages/python";
import ruby from "highlight.js/lib/languages/ruby";
import rust from "highlight.js/lib/languages/rust";
import scala from "highlight.js/lib/languages/scala";
import scss from "highlight.js/lib/languages/scss";
import sql from "highlight.js/lib/languages/sql";
import swift from "highlight.js/lib/languages/swift";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";
import { createLowlight } from "lowlight";
import React from "react";
import { codeLanguages, normalizeCodeLanguage } from "./code-languages";
import { monospaceFontFamily } from "./text-format-styles";

const highlighter = createLowlight({
  bash,
  c,
  cpp,
  csharp,
  css,
  dart,
  dockerfile,
  fsharp,
  go,
  gradle,
  groovy,
  java,
  javascript,
  json,
  kotlin,
  lua,
  makefile,
  markdown,
  php,
  powershell,
  python,
  ruby,
  rust,
  scala,
  scss,
  sql,
  swift,
  typescript,
  xml,
  yaml,
});

highlighter.registerAlias({
  javascript: ["jsx"],
  typescript: ["tsx"],
  xml: ["markup"],
});

export { codeLanguages, normalizeCodeLanguage } from "./code-languages";

export function isCodeLanguageSupported(language?: string): boolean {
  const name = normalizeCodeLanguage(language);
  return (
    codeLanguages.includes(name as (typeof codeLanguages)[number]) &&
    highlighter.registered(name)
  );
}

export const codeBlockCellMinWidth = "8rem";

export const codeBlockStyle: React.CSSProperties = {
  position: "relative",
  fontFamily: monospaceFontFamily,
  fontSize: "0.875rem",
  fontStyle: "normal",
  fontWeight: 400,
  letterSpacing: "normal",
  lineHeight: "1.5",
  textTransform: "none",
  tabSize: 2,
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
  backgroundColor: "hsl(var(--muted))",
  borderRadius: "0.375rem",
  padding: "0.75rem 1rem",
  paddingTop: "2.5rem",
};

const tokenColors: Record<string, string> = {
  comment: "#6b7280",
  prolog: "#6b7280",
  doctype: "#6b7280",
  keyword: "#a52b78",
  atrule: "#a52b78",
  boolean: "#a52b78",
  string: "#14804a",
  char: "#14804a",
  attr_value: "#14804a",
  function: "#2563a3",
  class_name: "#2563a3",
  tag: "#b52842",
  number: "#a34713",
  constant: "#a34713",
  property: "#b52842",
  operator: "#875314",
  punctuation: "#6b7280",
  selector: "#b52842",
  builtin: "#2563a3",
  variable: "#a34713",
  regex: "#14804a",
  literal: "#a52b78",
  title: "#2563a3",
  attr: "#b52842",
  meta: "#6b7280",
  built_in: "#2563a3",
  type: "#2563a3",
  symbol: "#a34713",
  regexp: "#14804a",
};

function renderToken(
  token: ElementContent | RootContent,
  key: number,
): React.ReactNode {
  if (token.type === "text") return token.value;
  if (token.type !== "element") return null;

  const names = Array.isArray(token.properties.className)
    ? token.properties.className
    : [];

  const kind = String(
    names.find((name) => String(name).startsWith("hljs-")) ?? "",
  ).replace(/^hljs-/, "");

  const color = tokenColors[kind.replaceAll("-", "_")];
  return (
    <span
      key={key}
      data-rte-syntax-token={kind}
      style={color ? { color } : undefined}
    >
      {token.children.map((child, index) => renderToken(child, index))}
    </span>
  );
}

export function renderCodeSyntax(
  text: string,
  language?: string,
): React.ReactNode {
  const name = normalizeCodeLanguage(language);
  if (!isCodeLanguageSupported(name)) return text;

  return highlighter
    .highlight(name, text)
    .children.map((token, index) => renderToken(token, index));
}
