import React from "react";
import {
  safeImageUrl,
  safeLinkUrl,
  type BodyBlock,
  type BodyInline,
  type RichTextValue,
} from "../lib/body-text";
import {
  emailColor,
  emailFontFamily,
  emailStyleValue,
  type EmailColors,
} from "../lib/email-style";
import {
  emailHeadingStyle,
  emailInlineCodeStyle,
  emailListStyle,
  emailParagraphStyle,
  emailQuoteStyle,
} from "../lib/email-text-styles";

export function emailInlineView(
  run: BodyInline,
  index: number,
  colors: EmailColors,
): React.ReactNode {
  const marks = run.marks;
  let content: React.ReactNode = run.break ? <br /> : run.text;
  if (marks?.bold) content = <strong>{content}</strong>;
  if (marks?.italic) content = <em>{content}</em>;
  if (marks?.underline) content = <u>{content}</u>;
  if (marks?.strikethrough) content = <s>{content}</s>;
  if (marks?.superscript) content = <sup>{content}</sup>;
  if (marks?.subscript) content = <sub>{content}</sub>;
  if (marks?.code) {
    content = (
      <code
        style={{
          ...emailInlineCodeStyle,
          fontFamily:
            emailFontFamily(marks?.fontFamily) ??
            emailInlineCodeStyle.fontFamily,
        }}
      >
        {content}
      </code>
    );
  }

  if (run.url && safeLinkUrl(run.url)) {
    content = (
      <a
        href={run.url}
        title={run.title}
        target={run.newTab ? "_blank" : undefined}
        rel={run.newTab ? "noopener noreferrer" : undefined}
        style={{ textDecoration: "underline" }}
      >
        {content}
      </a>
    );
  }

  return (
    <span
      key={index}
      style={{
        color: emailColor(marks?.color, colors),
        backgroundColor: emailColor(marks?.backgroundColor, colors),
        fontFamily: emailFontFamily(marks?.fontFamily),
        fontSize: emailStyleValue(marks?.fontSize),
        fontWeight: emailStyleValue(marks?.fontWeight),
        lineHeight: emailStyleValue(marks?.lineHeight),
        letterSpacing: emailStyleValue(
          marks?.letterSpacing === "tight"
            ? "-0.025em"
            : marks?.letterSpacing === "wide"
              ? "0.05em"
              : marks?.letterSpacing,
        ),
        textTransform: emailStyleValue(
          marks?.textTransform,
        ) as React.CSSProperties["textTransform"],
      }}
    >
      {content}
    </span>
  );
}

function blockView(
  block: BodyBlock,
  index: number,
  colors: EmailColors,
  inListItem = false,
): React.ReactNode {
  const content = block.content?.map((run, i) =>
    emailInlineView(run, i, colors),
  );

  const children = block.children?.map((child, i) =>
    blockView(child, i, colors, block.type === "listItem"),
  );

  const style: React.CSSProperties = {
    textAlign: emailStyleValue(block.align) as React.CSSProperties["textAlign"],
    marginLeft:
      block.indent && !(inListItem && block.type === "paragraph")
        ? `${block.indent * 1.5}em`
        : undefined,
    lineHeight: emailStyleValue(block.lineHeight),
  };

  switch (block.type) {
    case "paragraph":
      return (
        <p
          key={index}
          style={{
            ...emailParagraphStyle,
            ...style,
            marginLeft: style.marginLeft ?? 0,
          }}
        >
          {content?.length ? content : <br />}
        </p>
      );
    case "heading": {
      const level = Math.max(1, Math.min(6, block.level ?? 2));
      const Tag = `h${level}` as keyof React.JSX.IntrinsicElements;

      return (
        <Tag
          key={index}
          style={{
            ...emailHeadingStyle(level),
            ...style,
            marginLeft: style.marginLeft ?? 0,
            lineHeight: style.lineHeight ?? emailHeadingStyle(level).lineHeight,
          }}
        >
          {content}
        </Tag>
      );
    }
    case "quote":
      return (
        <blockquote
          key={index}
          style={{
            ...emailQuoteStyle,
            ...style,
            marginLeft: style.marginLeft ?? 0,
          }}
        >
          {children ?? content}
        </blockquote>
      );
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag
          key={index}
          start={block.ordered ? block.start : undefined}
          style={{
            ...emailListStyle,
            listStyleType:
              emailStyleValue(block.listStyleType) ??
              (block.ordered ? "decimal" : "disc"),
            ...style,
            marginLeft: style.marginLeft ?? 0,
          }}
        >
          {children}
        </Tag>
      );
    }
    case "listItem":
      return (
        <li key={index} style={style}>
          {typeof block.checked === "boolean"
            ? block.checked
              ? "☑ "
              : "☐ "
            : null}
          {children ?? content}
        </li>
      );
    case "code":
      return (
        <pre
          key={index}
          style={{
            fontFamily: "monospace",
            whiteSpace: "pre-wrap",
            backgroundColor: "#f3f4f6",
            color: "#111827",
            padding: "12px",
            ...style,
          }}
        >
          <code>{block.content?.map((run) => run.text).join("")}</code>
        </pre>
      );
    case "image": {
      if (!block.src || !safeImageUrl(block.src)) return null;

      const image = (
        <img
          src={block.src}
          alt={block.alt ?? block.caption ?? ""}
          title={block.title}
          width={typeof block.width === "number" ? block.width : undefined}
          style={{
            display: "block",
            maxWidth: "100%",
            width: emailStyleValue(block.width),
            height: "auto",
          }}
        />
      );

      return (
        <div
          key={index}
          style={{
            textAlign: (emailStyleValue(block.align) ??
              "center") as React.CSSProperties["textAlign"],
            margin: "0 auto",
          }}
        >
          {block.linkUrl && safeLinkUrl(block.linkUrl) ? (
            <a
              href={block.linkUrl}
              title={block.linkTitle}
              target={block.linkNewTab ? "_blank" : undefined}
              rel={block.linkNewTab ? "noopener noreferrer" : undefined}
            >
              {image}
            </a>
          ) : (
            image
          )}
          {block.caption && <div>{block.caption}</div>}
        </div>
      );
    }
    case "table":
      return (
        <table
          key={index}
          cellSpacing={0}
          cellPadding={0}
          style={{
            borderCollapse: "collapse",
            maxWidth: "100%",
            marginLeft: emailStyleValue(block.marginLeft),
          }}
        >
          <tbody>{children}</tbody>
        </table>
      );
    case "tableRow":
      return (
        <tr key={index} style={{ height: emailStyleValue(block.size) }}>
          {children}
        </tr>
      );
    case "tableCell": {
      const Tag = block.header ? "th" : "td";
      const borders = Object.fromEntries(
        (["top", "right", "bottom", "left"] as const).map((side) => {
          const border = block.borders?.[side] as
            | { size?: number; color?: string; style?: string }
            | undefined;

          return [
            `border${side[0].toUpperCase()}${side.slice(1)}`,
            border?.size === 0
              ? "none"
              : `${typeof border?.size === "number" && Number.isFinite(border.size) ? border.size : 1}px ${emailStyleValue(border?.style) ?? "solid"} ${emailColor(border?.color, colors) ?? "#d1d5db"}`,
          ];
        }),
      );

      return (
        <Tag
          key={index}
          colSpan={block.colSpan}
          rowSpan={block.rowSpan}
          style={{
            ...borders,
            padding: "8px 12px",
            verticalAlign: "top",
            background: emailColor(block.background, colors),
            ...style,
          }}
        >
          {children}
        </Tag>
      );
    }
    case "rule":
      return <hr key={index} />;
    case "toggle":
      return (
        <div key={index} style={style}>
          {children}
        </div>
      );
    case "equation":
      return (
        <pre key={index} style={{ fontFamily: "monospace", ...style }}>
          {content}
        </pre>
      );
  }
}

/** Email-safe blocks used by BodyTextReader's email appearance. */
export function emailBlockViews(value: RichTextValue, colors: EmailColors) {
  return value.map((block, index) => blockView(block, index, colors));
}
