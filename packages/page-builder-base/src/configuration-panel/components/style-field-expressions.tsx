"use client";

import { useEditorArgs } from "@hacado/builder/editor";
import { TextInput } from "@hacado/builder/inputs";
import { useI18n } from "@hacado/i18n/client";
import { cn } from "@hacado/ui/cn";
import { evaluate, getExpressionError } from "@hacado/utils/expression";
import { useCallback, useMemo } from "react";
import * as z from "zod";
import { applyFieldResults, coerceStyleValue } from "../../style/expressions";
import {
  describeStyleFields,
  StyleField,
  StyleFieldHint,
  StyleFieldKey,
} from "../../style/fields";
import { StyleDefinition } from "../../style/types";

const MAX_HINT_KEYWORDS = 8;

type Outcome =
  | { kind: "ok"; raw: unknown }
  | { kind: "invalid" }
  | { kind: "canvasOnly" };

function run(code: string, args: Record<string, any>): Outcome | null {
  if (!code.trim()) return null;
  if (getExpressionError(code)) return { kind: "invalid" };

  try {
    const raw = evaluate(code, args);
    if (raw === undefined || raw === null || raw === "") {
      return { kind: "canvasOnly" };
    }

    return { kind: "ok", raw };
  } catch {
    return { kind: "canvasOnly" };
  }
}

function formatLeaf(value: unknown): string {
  if (
    value &&
    typeof value === "object" &&
    "value" in value &&
    "unit" in value
  ) {
    return `${value.value}${value.unit}`;
  }

  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const humanize = (key: string) =>
  key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

function useFieldLabel() {
  const t = useI18n();
  return useCallback(
    (keys: StyleFieldKey[]) =>
      keys
        .map((key) => {
          if (typeof key === "number") return `#${key + 1}`;

          const i18nKey = `builder.pageBuilder.styles.fields.${key}` as const;
          return t.has(i18nKey) ? t(i18nKey as never) : humanize(key);
        })
        .join(" › "),
    [t],
  );
}

function useHintText() {
  const t = useI18n();
  return useCallback(
    (hint: StyleFieldHint) => {
      const parts: string[] = [];
      if (hint.length) {
        parts.push(
          t("builder.pageBuilder.styles.expression.hint.length", {
            units: hint.length.units.filter(Boolean).join(", "),
          }),
        );
      }

      if (hint.number) {
        const { min, max } = hint.number;
        parts.push(
          min !== undefined && max !== undefined
            ? t("builder.pageBuilder.styles.expression.hint.numberRange", {
                min,
                max,
              })
            : t("builder.pageBuilder.styles.expression.hint.number"),
        );
      }

      if (hint.color) {
        parts.push(t("builder.pageBuilder.styles.expression.hint.color"));
      }

      if (hint.boolean) {
        parts.push(t("builder.pageBuilder.styles.expression.hint.boolean"));
      }

      if (hint.keywords?.length) {
        const shown = hint.keywords
          .slice(0, MAX_HINT_KEYWORDS)
          .map((k) => `"${k}"`);

        if (hint.keywords.length > MAX_HINT_KEYWORDS) shown.push("…");
        parts.push(
          t("builder.pageBuilder.styles.expression.hint.keywords", {
            keywords: shown.join(", "),
          }),
        );
      }

      if (hint.text && !parts.length) {
        parts.push(t("builder.pageBuilder.styles.expression.hint.text"));
      }

      return parts.join(t("builder.pageBuilder.styles.expression.hint.or"));
    },
    [t],
  );
}

const FieldRow = ({
  field,
  code,
  label,
  hint,
  args,
  inline,
  onChange,
}: {
  field: StyleField;
  code: string;
  label: string;
  hint: string;
  args: Record<string, any>;
  /** The style's own input holds the expression box; only show the result. */
  inline?: boolean;
  onChange: (path: string, code: string) => void;
}) => {
  const t = useI18n();
  const outcome = useMemo(() => run(code, args), [code, args]);
  const coerced =
    outcome?.kind === "ok"
      ? coerceStyleValue({ schema: field.schema }, outcome.raw)
      : undefined;

  const message =
    outcome?.kind === "invalid"
      ? {
          error: true,
          text: t("builder.pageBuilder.styles.expression.invalid"),
        }
      : outcome?.kind === "canvasOnly"
        ? {
            error: false,
            text: t("builder.pageBuilder.styles.expression.canvasOnly"),
          }
        : outcome?.kind === "ok" && coerced === null
          ? {
              error: true,
              text: t("builder.pageBuilder.styles.expression.notValid"),
            }
          : outcome?.kind === "ok"
            ? {
                error: false,
                text: t("builder.pageBuilder.styles.expression.fieldResult", {
                  value: formatLeaf(coerced),
                }),
              }
            : null;

  if (inline) {
    return (
      <p
        className={cn(
          "text-xs",
          message?.error ? "text-destructive" : "text-muted-foreground",
        )}
      >
        <span className="font-medium">{label}:</span> {message?.text ?? hint}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <TextInput
        label={label}
        defaultValue={code}
        onChange={(next) => onChange(field.path, next)}
        placeholder={t("builder.pageBuilder.styles.expression.placeholder")}
        helperText={hint}
        debounceMs={300}
      />
      {message && (
        <p
          className={cn(
            "text-xs",
            message.error ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {message.text}
        </p>
      )}
    </div>
  );
};

/**
 * One expression box per field of the style value (or one for the whole value
 * of a single-value style). Empty boxes keep the fixed value set above.
 */
export const StyleFieldExpressions = <TSchema extends z.ZodType>({
  style,
  value,
  expressions,
  inline,
  onChange,
}: {
  style: StyleDefinition<TSchema>;
  value: unknown;
  expressions: Record<string, string>;
  /** Expression boxes live inside the style's input; list only the fields that have one. */
  inline?: boolean;
  onChange: (expressions: Record<string, string>) => void;
}) => {
  const t = useI18n();
  const args = useEditorArgs();
  const labelFor = useFieldLabel();
  const hintFor = useHintText();
  const fields = useMemo(
    () => describeStyleFields(style.schema, value),
    [style.schema, value],
  );

  const css = useMemo(() => {
    const results: Record<string, unknown> = {};
    for (const [path, code] of Object.entries(expressions)) {
      const outcome = run(code, args);
      if (outcome?.kind === "ok") results[path] = outcome.raw;
    }

    if (!Object.keys(results).length) return null;

    const next = applyFieldResults(style, value, results);
    return style.renderToCSS(next as never, true);
  }, [expressions, args, style, value]);

  const updateField = useCallback(
    (path: string, code: string) => {
      const next = { ...expressions };
      if (code.trim()) next[path] = code;
      else delete next[path];

      onChange(next);
    },
    [expressions, onChange],
  );

  return (
    <div className="flex flex-col gap-2 border-l-2 border-muted pl-2">
      <p className="text-xs text-muted-foreground">
        {t("builder.pageBuilder.styles.expression.helperText")}
      </p>
      {fields
        .filter((field) => !inline || expressions[field.path] !== undefined)
        .map((field) => (
          <FieldRow
            inline={inline}
            key={field.path}
            field={field}
            code={expressions[field.path] ?? ""}
            label={
              field.path === ""
                ? t("builder.pageBuilder.styles.expression.label")
                : labelFor(field.keys)
            }
            hint={hintFor(field.hint)}
            args={args}
            onChange={updateField}
          />
        ))}
      {css && (
        <p className="font-mono text-xs text-muted-foreground">
          {t("builder.pageBuilder.styles.expression.preview", { css })}
        </p>
      )}
    </div>
  );
};
