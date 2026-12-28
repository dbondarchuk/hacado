import React from "react";
import {
  articleCodeStyle,
  articleHeadingStyle,
  articleLinkStyle,
  articleParagraphStyle,
  articleQuoteStyle,
  articleRuleStyle,
  type RichTextAppearance,
} from "../lib/article-styles";
import type { BodyBlock, BodyInline } from "../lib/body-text";
import { safeImageUrl, safeLinkUrl, toBodyTextValue } from "../lib/body-text";
import {
  codeBlockCellMinWidth,
  codeBlockStyle,
  renderCodeSyntax,
} from "../lib/code-syntax";
import {
  emailHeadingStyle,
  emailInlineCodeStyle,
  emailListStyle,
  emailParagraphStyle,
  emailQuoteStyle,
} from "../lib/email-text-styles";
import {
  headingLevelStyle,
  inlineCodeStyle,
  listStyle,
  quoteStyle,
} from "../lib/text-format-styles";
import { CodeBlockActions } from "./code-block-actions";
import { emailBlockViews, emailInlineView } from "./email-body-view";
import { RichTextImage } from "./rich-text-image";

export function inlineView(
  inline: BodyInline,
  index: number,
  appearance?: RichTextAppearance,
) {
  let content: React.ReactNode = inline.break ? <br /> : inline.text;
  const marks = inline.marks;
  if (marks?.bold) content = <strong>{content}</strong>;
  if (marks?.italic) content = <em>{content}</em>;
  if (marks?.underline) content = <u>{content}</u>;
  if (marks?.strikethrough) content = <s>{content}</s>;
  if (marks?.superscript) content = <sup>{content}</sup>;
  if (marks?.subscript) content = <sub>{content}</sub>;
  if (marks?.code) {
    content = (
      <code
        data-rte-inline-code="true"
        style={{
          ...(appearance === "email" ? emailInlineCodeStyle : inlineCodeStyle),
          fontFamily:
            marks.fontFamily ??
            (appearance === "email"
              ? emailInlineCodeStyle.fontFamily
              : inlineCodeStyle.fontFamily),
        }}
      >
        {content}
      </code>
    );
  }

  if (inline.url && safeLinkUrl(inline.url)) {
    content = (
      <a
        href={inline.url}
        title={inline.title}
        data-rte-default-link-style={
          appearance === "article" ? "true" : undefined
        }
        style={
          appearance === "article"
            ? articleLinkStyle
            : { textDecoration: "underline" }
        }
        target={inline.newTab ? "_blank" : undefined}
        rel={inline.newTab ? "noopener noreferrer" : undefined}
      >
        {content}
      </a>
    );
  }

  const style = marks && {
    color: marks.color,
    backgroundColor: marks.backgroundColor,
    fontSize: marks.fontSize,
    fontFamily: marks.fontFamily,
    fontWeight: marks.fontWeight,
    lineHeight: marks.lineHeight,
    letterSpacing:
      marks.letterSpacing === "tight"
        ? "-0.025em"
        : marks.letterSpacing === "wide"
          ? "0.05em"
          : marks.letterSpacing,
    textTransform: marks.textTransform as React.CSSProperties["textTransform"],
  };

  return (
    <span key={index} style={style} data-body-kind={inline.kind}>
      {content}
    </span>
  );
}

export function blockView(
  block: BodyBlock,
  index: number,
  editable = false,
  inTableCell = false,
  appearance?: RichTextAppearance,
  imageZoom = true,
  inListItem = false,
): React.ReactNode {
  const content = block.content?.map((leaf, i) =>
    inlineView(leaf, i, appearance),
  );

  const emptyContent = !block.content?.some((leaf) => leaf.text || leaf.break);
  const children = block.children?.map((child, childIndex) =>
    blockView(
      child,
      childIndex,
      editable,
      inTableCell || block.type === "tableCell",
      appearance,
      imageZoom,
      block.type === "listItem",
    ),
  );

  const style = {
    textAlign: block.align as React.CSSProperties["textAlign"],
    marginLeft:
      block.indent && !(inListItem && block.type === "paragraph")
        ? `${block.indent * 1.5}em`
        : undefined,
    lineHeight: block.lineHeight,
    listStyleType: block.listStyleType as React.CSSProperties["listStyleType"],
  };

  switch (block.type) {
    case "table":
      return (
        <div
          key={index}
          data-rte-table-wrapper="true"
          style={{
            maxWidth: "100%",
            overflowX: "auto",
            ...(appearance === "article" ? { paddingBlock: "1.25rem" } : {}),
          }}
        >
          <table
            data-rte-table="true"
            data-rte-table-align={
              block.align || (block.marginLeft == null ? "center" : undefined)
            }
            style={{
              borderCollapse: "collapse",
              tableLayout: "fixed",
              width: "max-content",
              marginLeft:
                block.align === "center" ||
                block.align === "right" ||
                (!block.align && block.marginLeft == null)
                  ? "auto"
                  : block.align === "left"
                    ? 0
                    : block.marginLeft,
              marginRight:
                block.align === "center" ||
                block.align === "left" ||
                (!block.align && block.marginLeft == null)
                  ? "auto"
                  : block.align === "right"
                    ? 0
                    : undefined,
            }}
          >
            {block.colSizes?.length ? (
              <colgroup>
                {block.colSizes.map((width, i) => (
                  <col
                    key={i}
                    style={{ width: width > 0 ? width : undefined }}
                  />
                ))}
              </colgroup>
            ) : null}
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    case "tableRow":
      return (
        <tr key={index} style={{ height: block.size }}>
          {children}
        </tr>
      );
    case "tableCell": {
      const Tag = block.header ? "th" : "td";
      const borderStyle = Object.fromEntries(
        (["top", "right", "bottom", "left"] as const).map((side) => {
          const border = block.borders?.[side];
          const borderInfo =
            typeof border === "object" && border !== null
              ? (border as { size?: number; color?: string; style?: string })
              : undefined;

          const size = borderInfo?.size;
          return [
            `border${side[0].toUpperCase()}${side.slice(1)}`,
            size === undefined
              ? "1px solid hsl(var(--border))"
              : size > 0
                ? `${size}px ${borderInfo?.style ?? "solid"} ${borderInfo?.color ?? "hsl(var(--border))"}`
                : "none",
          ];
        }),
      );

      return (
        <Tag
          key={index}
          colSpan={block.colSpan}
          rowSpan={block.rowSpan}
          data-rte-table-cell-align={block.align || undefined}
          data-rte-borders={
            block.borders ? JSON.stringify(block.borders) : undefined
          }
          style={{
            ...borderStyle,
            minWidth: 48,
            padding:
              appearance === "article" ? "0.5rem 1rem" : "0.5rem 0.75rem",
            ...(appearance === "article" && block.header
              ? { fontWeight: "normal" }
              : {}),
            verticalAlign: "top",
            textAlign: (block.align ??
              "left") as React.CSSProperties["textAlign"],
            background: block.background,
          }}
        >
          {children}
        </Tag>
      );
    }
    case "heading": {
      const level = Math.min(6, Math.max(1, block.level ?? 2));
      const headingStyle = headingLevelStyle(level);
      const Tag = `h${level}` as keyof React.JSX.IntrinsicElements;
      return (
        <Tag
          key={index}
          style={{
            ...headingStyle,
            ...(appearance === "article"
              ? articleHeadingStyle(level)
              : appearance === "email"
                ? emailHeadingStyle(level)
                : {}),
            ...style,
            ...(appearance === "email" && !block.indent
              ? { marginLeft: 0 }
              : {}),
            lineHeight:
              block.lineHeight ??
              (appearance === "article"
                ? articleHeadingStyle(level).lineHeight
                : headingStyle.lineHeight),
          }}
          data-rte-default-line-height={
            block.lineHeight === undefined ? "true" : undefined
          }
          data-rte-article-line-height={
            appearance === "article" && block.lineHeight === undefined
              ? "true"
              : undefined
          }
          data-rte-default-heading="true"
        >
          {content}
          {editable && emptyContent && <br data-rte-empty-line="true" />}
        </Tag>
      );
    }
    case "quote":
      return (
        <blockquote
          key={index}
          style={{
            ...quoteStyle,
            ...(appearance === "article"
              ? articleQuoteStyle
              : appearance === "email"
                ? emailQuoteStyle
                : {}),
            ...style,
            ...(appearance === "email" && !block.indent
              ? { marginLeft: 0 }
              : {}),
          }}
        >
          {children ?? content}
        </blockquote>
      );
    case "list":
      return block.ordered ? (
        <ol
          key={index}
          start={block.start}
          style={{
            ...listStyle,
            ...(appearance === "email" ? emailListStyle : {}),
            ...style,
            ...(appearance === "email" && !block.indent
              ? { marginLeft: 0 }
              : {}),
            listStyleType: block.listStyleType ?? "decimal",
          }}
        >
          {children}
        </ol>
      ) : (
        <ul
          key={index}
          style={{
            ...listStyle,
            ...(appearance === "email" ? emailListStyle : {}),
            ...style,
            ...(appearance === "email" && !block.indent
              ? { marginLeft: 0 }
              : {}),
            listStyleType: block.listStyleType ?? "disc",
          }}
        >
          {children}
        </ul>
      );
    case "listItem":
      return (
        <li key={index} style={style}>
          {typeof block.checked === "boolean" && (
            <input
              type="checkbox"
              checked={block.checked}
              disabled
              readOnly
              contentEditable={false}
              data-rte-task-checkbox="true"
              style={{ marginRight: "0.4em" }}
            />
          )}
          {children ?? content}
        </li>
      );
    case "code": {
      const text = block.content?.map((leaf) => leaf.text).join("") ?? "";
      return (
        <pre
          key={index}
          data-rte-code-block="true"
          data-rte-code-cell-min-width={
            editable && inTableCell ? "true" : undefined
          }
          data-rte-default-code-line-height={
            block.lineHeight === undefined ? "true" : undefined
          }
          data-rte-article-code-line-height={
            appearance === "article" && block.lineHeight === undefined
              ? "true"
              : undefined
          }
          data-code-language={block.language || undefined}
          data-code-meta={block.codeMeta || undefined}
          style={{
            ...codeBlockStyle,
            ...(appearance === "article" ? articleCodeStyle : {}),
            ...style,
            minWidth: inTableCell ? codeBlockCellMinWidth : undefined,
            lineHeight:
              block.lineHeight ??
              (appearance === "article"
                ? articleCodeStyle.lineHeight
                : codeBlockStyle.lineHeight),
          }}
        >
          {!editable && (
            <CodeBlockActions language={block.language} text={text} />
          )}
          <code
            style={{
              fontFamily: "inherit",
              fontSize: "inherit",
            }}
          >
            {editable ? text : renderCodeSyntax(text, block.language)}
            {(text.endsWith("\n") || (editable && !text)) && (
              <br data-rte-code-sentinel="true" />
            )}
          </code>
        </pre>
      );
    }
    case "equation":
      return (
        <pre
          key={index}
          data-body-type="equation"
          style={{ ...style, fontFamily: "monospace" }}
        >
          {content}
        </pre>
      );
    case "toggle":
      return (
        <div
          key={index}
          data-body-type="toggle"
          style={{
            ...style,
            borderLeft: "1px solid hsl(var(--border))",
            paddingLeft: "0.75rem",
          }}
        >
          {children}
        </div>
      );
    case "rule":
      return (
        <hr
          key={index}
          style={appearance === "article" ? articleRuleStyle : undefined}
        />
      );
    case "image": {
      if (!block.src || !safeImageUrl(block.src)) return null;

      const image = (
        <img
          src={block.src}
          alt={block.alt ?? block.caption ?? ""}
          title={block.title}
          loading="lazy"
          draggable={false}
          style={{
            display: "block",
            width: "100%",
            height: "auto",
            maxWidth: "100%",
          }}
        />
      );

      return (
        <figure
          key={index}
          data-rte-image="true"
          data-rte-image-align={block.align}
          contentEditable={editable ? false : undefined}
          style={{
            margin:
              block.align === "left"
                ? "0 auto 0 0"
                : block.align === "right"
                  ? "0 0 0 auto"
                  : "0 auto",
            maxWidth: "100%",
            ...(appearance === "article" ? { paddingBlock: "0.625rem" } : {}),
            width: block.width ?? "fit-content",
            textAlign: "center",
          }}
        >
          {!editable && imageZoom ? (
            <RichTextImage
              src={block.src}
              alt={block.alt ?? block.caption ?? ""}
              title={block.title}
              width={block.width}
              linkUrl={
                block.linkUrl && safeLinkUrl(block.linkUrl)
                  ? block.linkUrl
                  : undefined
              }
              linkTitle={block.linkTitle}
              linkNewTab={block.linkNewTab}
            />
          ) : block.linkUrl && safeLinkUrl(block.linkUrl) ? (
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
          {block.caption && (
            <figcaption
              data-rte-image-caption="true"
              style={{
                marginTop: "0.5rem",
                textAlign: "center",
                ...(editable ? { userSelect: "none" } : {}),
              }}
            >
              {block.caption}
            </figcaption>
          )}
        </figure>
      );
    }
    default:
      return (
        <p
          key={index}
          style={{
            ...(appearance === "article"
              ? articleParagraphStyle
              : appearance === "email"
                ? emailParagraphStyle
                : {}),
            ...style,
            ...(appearance === "email" && !block.indent
              ? { marginLeft: 0 }
              : {}),
          }}
        >
          {content}
          {emptyContent && (
            <br data-rte-empty-line={editable ? "true" : undefined} />
          )}
        </p>
      );
  }
}

export function BodyTextReader({
  value,
  className,
  inline = false,
  id,
  appearance,
  imageZoom = true,
  colors,
}: {
  value: unknown;
  className?: string;
  inline?: boolean;
  id?: string;
  appearance?: RichTextAppearance;
  /** Enable image preview in read-only content. Disable in builder previews. */
  imageZoom?: boolean;
  /** Resolved palette for email color tokens. */
  colors?: Record<string, unknown>;
}) {
  if (appearance === "email") {
    const blocks = toBodyTextValue(value);
    if (inline) {
      const content = blocks.flatMap((block) => block.content ?? []);
      return (
        <span id={id} className={className}>
          {content.map((leaf, index) => emailInlineView(leaf, index, colors))}
        </span>
      );
    }

    const content = emailBlockViews(blocks, colors);
    return id || className ? (
      <div id={id} className={className}>
        {content}
      </div>
    ) : (
      <>{content}</>
    );
  }

  if (inline) {
    const content = toBodyTextValue(value).flatMap(
      (block) => block.content ?? [],
    );

    return (
      <span id={id} className={className}>
        {content.map((leaf, index) => inlineView(leaf, index, appearance))}
      </span>
    );
  }

  return (
    <div
      id={id}
      className={className}
      style={
        appearance === "article"
          ? { whiteSpace: "pre-wrap", overflowWrap: "break-word" }
          : undefined
      }
    >
      {toBodyTextValue(value).map((block, index) =>
        blockView(block, index, false, false, appearance, imageZoom),
      )}
    </div>
  );
}
