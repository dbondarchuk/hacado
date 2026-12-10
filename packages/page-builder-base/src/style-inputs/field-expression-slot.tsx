"use client";

import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { Input } from "@hacado/ui/input";
import { SquareFunction } from "lucide-react";
import React from "react";
import { FieldExpressionsControl } from "../style/types";

const COMMIT_DELAY_MS = 300;

const ExpressionInput = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const t = useI18n();
  const [draft, setDraft] = React.useState(value);
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  React.useEffect(() => setDraft(value), [value]);
  React.useEffect(() => {
    if (draft === value) return;

    const timer = setTimeout(() => onChangeRef.current(draft), COMMIT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, value]);

  return (
    <Input
      h="sm"
      className="font-mono text-xs"
      value={draft}
      autoFocus={!value}
      placeholder={t("builder.pageBuilder.styles.expression.label")}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => draft !== value && onChange(draft)}
    />
  );
};

/** Wraps one field's input with an fx button that swaps it for an expression box. */
export const FieldExpressionSlot = ({
  path,
  control,
  children,
}: {
  path: string;
  control?: FieldExpressionsControl;
  children: React.ReactNode;
}) => {
  const t = useI18n();
  if (!control) return <>{children}</>;

  const code = control.values[path];
  const active = code !== undefined;

  return (
    <div className="flex w-full min-w-0 items-center gap-1">
      <div className="min-w-0 flex-1">
        {active ? (
          <ExpressionInput
            value={code}
            onChange={(next) => control.onChange(path, next)}
          />
        ) : (
          children
        )}
      </div>
      <Button
        type="button"
        size="xs"
        variant={active ? "secondary" : "ghost"}
        aria-pressed={active}
        aria-label={t("builder.pageBuilder.styles.expression.toggle")}
        title={t("builder.pageBuilder.styles.expression.toggle")}
        onClick={() => control.onChange(path, active ? undefined : "")}
      >
        <SquareFunction className="size-3.5" />
      </Button>
    </div>
  );
};
