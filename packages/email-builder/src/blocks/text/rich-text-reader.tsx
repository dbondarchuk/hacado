import {
  safeImageUrl,
  safeLinkUrl,
  type BodyBlock,
  type BodyInline,
  type RichTextValue,
} from "@hacado/rte-inline/body-value";
import { EMAIL_BRAND_COLOR_FALLBACK } from "@hacado/utils/email-brand-colors";
import React from "react";

type Colors = Record<string, unknown> | undefined;

function emailColor(
  value: string | undefined,
  colors: Colors,
): string | undefined {
  if (!value) return undefined;

  const token = /^hsl\(\s*var\(--value-([a-z-]+)-color\)\s*\)$/i.exec(value);
  if (!token) return value.includes("var(") ? undefined : value;

  const key = token[1].replace(/-([a-z])/g, (_, letter: string) =>
    letter.toUpperCase(),
  );

  const result =
    colors?.[key] ??
    (EMAIL_BRAND_COLOR_FALLBACK as Record<string, string>)[key];

  return typeof result === "string" && !result.includes("var(")
    ? result
    : undefined;
}

function inlineView(
  run: BodyInline,
  index: number,
  colors: Colors,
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
          fontFamily: "monospace",
          backgroundColor: "#f3f4f6",
          padding: "2px 4px",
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
        fontFamily: marks?.fontFamily?.includes("var(")
          ? undefined
          : marks?.fontFamily,
        fontSize: marks?.fontSize,
        fontWeight: marks?.fontWeight,
        lineHeight: marks?.lineHeight,
        letterSpacing:
          marks?.letterSpacing === "tight"
            ? "-0.025em"
            : marks?.letterSpacing === "wide"
              ? "0.05em"
              : marks?.letterSpacing,
        textTransform:
          marks?.textTransform as React.CSSProperties["textTransform"],
      }}
    >
      {content}
    </span>
  );
}

function blockView(
  block: BodyBlock,
  index: number,
  colors: Colors,
): React.ReactNode {
  const content = block.content?.map((run, i) => inlineView(run, i, colors));
  const children = block.children?.map((child, i) =>
    blockView(child, i, colors),
  );

  const style: React.CSSProperties = {
    textAlign: block.align as React.CSSProperties["textAlign"],
    marginLeft: block.indent ? `${block.indent * 1.5}em` : undefined,
    lineHeight: block.lineHeight,
  };

  switch (block.type) {
    case "paragraph":
      return (
        <p key={index} style={{ margin: "0 0 1em", ...style }}>
          {content?.length ? content : <br />}
        </p>
      );
    case "heading": {
      const Tag =
        `h${Math.max(1, Math.min(6, block.level ?? 2))}` as keyof React.JSX.IntrinsicElements;

      return (
        <Tag key={index} style={style}>
          {content}
        </Tag>
      );
    }
    case "quote":
      return (
        <blockquote
          key={index}
          style={{
            borderLeft: "4px solid #d1d5db",
            paddingLeft: "16px",
            fontStyle: "italic",
            ...style,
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
            paddingLeft: "24px",
            listStyleType:
              block.listStyleType ?? (block.ordered ? "decimal" : "disc"),
            ...style,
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
            width: block.width,
            height: "auto",
          }}
        />
      );

      return (
        <div
          key={index}
          style={{
            textAlign: (block.align ??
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
            marginLeft: block.marginLeft,
          }}
        >
          <tbody>{children}</tbody>
        </table>
      );
    case "tableRow":
      return (
        <tr key={index} style={{ height: block.size }}>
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
              : `${border?.size ?? 1}px ${border?.style ?? "solid"} ${emailColor(border?.color, colors) ?? "#d1d5db"}`,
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

export function EmailRichTextReader({
  value,
  colors,
}: {
  value: RichTextValue;
  colors?: Colors;
}) {
  return <>{value.map((block, index) => blockView(block, index, colors))}</>;
}
