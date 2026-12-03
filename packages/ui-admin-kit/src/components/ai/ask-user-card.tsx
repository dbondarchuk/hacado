"use client";

import { useI18n } from "@hacado/i18n/client";
import type { AskUserInput, AskUserRequest } from "@hacado/types/ai";
import { Button } from "@hacado/ui/button";
import { memo, useCallback, useMemo, useState, type ReactNode } from "react";
import { AiActionLink } from "./action-link";
import type { AskUserInputChange } from "./ask-user-input-registry";
import { formatLabeledAskUserValue } from "./format-ask-user-answer";

const SELECT_DATE_VALUE = "select_date";

function collectInputs(askUser: AskUserRequest): AskUserInput[] {
  const inputs: AskUserInput[] = [];

  if (askUser.input) inputs.push(askUser.input);
  if (askUser.inputs?.length) inputs.push(...askUser.inputs);

  return inputs;
}

function formatStructuredAnswer(
  values: Record<string, string>,
  labels: Record<string, string>,
): string {
  const entries = Object.entries(values).filter(([, value]) => value.trim());

  if (entries.length === 1) {
    const [name, value] = entries[0]!;
    return formatLabeledAskUserValue(value, labels[name]);
  }

  const payload: Record<string, string> = {};

  for (const [name, value] of entries) {
    payload[name] = formatLabeledAskUserValue(value, labels[name]);
  }

  return JSON.stringify(payload);
}

function isDateLikeInput(input: AskUserInput): boolean {
  return input.kind === "date" || input.kind === "datetime";
}

function looksLikeIsoDateTime(value: string): boolean {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return true;

  return (
    /^\d{4}-\d{2}-\d{2}T/.test(trimmed) ||
    Boolean(trimmed.includes("T") && Date.parse(trimmed))
  );
}

function DefaultStructuredField(props: {
  input: AskUserInput;
  value: string;
  onChange: AskUserInputChange;
  disabled?: boolean;
}) {
  const { input, value, onChange, disabled } = props;
  const placeholder =
    input.placeholder ??
    (["customer", "member", "page", "asset", "service", "addon"].includes(
      input.kind,
    )
      ? "ID or search…"
      : undefined);

  if (input.kind === "options" && input.options?.length) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {input.options.map((option) => (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={value === option.value ? "default" : "outline"}
            className="h-7 text-[11px]"
            disabled={disabled}
            onClick={() => onChange(option.value, option.label)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    );
  }

  if (input.kind === "textarea") {
    return (
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={input.placeholder}
        disabled={disabled}
        rows={4}
        className="border-input bg-background min-w-0 w-full rounded-md border px-2 py-1.5 text-[11px]"
      />
    );
  }

  const inputType =
    input.kind === "date"
      ? "date"
      : input.kind === "datetime"
        ? "datetime-local"
        : "text";

  return (
    <input
      type={inputType}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className="border-input bg-background h-7 min-w-0 w-full rounded-md border px-2 text-[11px]"
    />
  );
}

const StructuredInputField = memo(function StructuredInputField(props: {
  input: AskUserInput;
  value: string;
  required: boolean;
  disabled?: boolean;
  onFieldChange: (name: string, value: string, label?: string) => void;
  renderInput?: (
    input: AskUserInput,
    value: string,
    onChange: AskUserInputChange,
    disabled?: boolean,
  ) => ReactNode;
}) {
  const { input, value, required, disabled, onFieldChange, renderInput } =
    props;

  const handleChange = useCallback<AskUserInputChange>(
    (nextValue, label) => {
      onFieldChange(input.name, nextValue, label);
    },
    [input.name, onFieldChange],
  );

  return (
    <div className="space-y-1">
      <div className="text-muted-foreground text-[11px] font-medium">
        {input.label}
        {required ? <span className="text-destructive ml-0.5">*</span> : null}
      </div>
      {renderInput ? (
        renderInput(input, value, handleChange, disabled)
      ) : (
        <DefaultStructuredField
          input={input}
          value={value}
          disabled={disabled}
          onChange={handleChange}
        />
      )}
    </div>
  );
});

export function AiAskUserCard(props: {
  askUser: AskUserRequest;
  onAnswer?: (answer: string) => void;
  onSkip?: () => void;
  disabled?: boolean;
  /** Keep the question visible; hide options / inputs / skip. */
  hideActions?: boolean;
  renderInput?: (
    input: AskUserInput,
    value: string,
    onChange: AskUserInputChange,
    disabled?: boolean,
  ) => ReactNode;
}) {
  const t = useI18n("admin");
  const { askUser } = props;
  const hideActions = Boolean(props.hideActions);
  const [custom, setCustom] = useState("");
  const structuredInputs = useMemo(() => collectInputs(askUser), [askUser]);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [fieldLabels, setFieldLabels] = useState<Record<string, string>>({});
  const [pickingDate, setPickingDate] = useState(false);

  const dateLikeInputs = useMemo(
    () => structuredInputs.filter(isDateLikeInput),
    [structuredInputs],
  );

  const nonDateInputs = useMemo(
    () => structuredInputs.filter((input) => !isDateLikeInput(input)),
    [structuredInputs],
  );

  const hasSelectDateOption = Boolean(
    askUser.options?.some((option) => option.value === SELECT_DATE_VALUE),
  );

  const confirmWithDatePicker =
    Boolean(askUser.options?.length) &&
    hasSelectDateOption &&
    dateLikeInputs.length > 0 &&
    nonDateInputs.length === 0;

  const showLegacyOptions =
    !hideActions &&
    Boolean(askUser.options?.length) &&
    !structuredInputs.length &&
    !confirmWithDatePicker;

  const showConfirmOptions =
    !hideActions && confirmWithDatePicker && !pickingDate;

  const showStructuredInputs =
    !hideActions &&
    structuredInputs.length > 0 &&
    (!confirmWithDatePicker || pickingDate);

  const showLegacyCustom =
    !hideActions &&
    !structuredInputs.length &&
    !confirmWithDatePicker &&
    askUser.allowCustomAnswer !== false &&
    (!askUser.options?.length || askUser.allowCustomAnswer === true);

  const handleFieldChange = useCallback(
    (name: string, value: string, label?: string) => {
      setFieldValues((current) =>
        current[name] === value ? current : { ...current, [name]: value },
      );

      setFieldLabels((current) => {
        const trimmed = label?.trim();

        if (trimmed) {
          if (current[name] === trimmed) return current;

          return { ...current, [name]: trimmed };
        }

        if (!(name in current)) return current;

        const next = { ...current };
        delete next[name];
        return next;
      });
    },
    [],
  );

  const visibleInputs = confirmWithDatePicker
    ? dateLikeInputs
    : structuredInputs;

  const structuredComplete = visibleInputs.every((input) => {
    if (confirmWithDatePicker || input.required !== false) {
      return Boolean(fieldValues[input.name]?.trim());
    }

    return true;
  });

  const submitStructured = () => {
    if (!structuredComplete || props.disabled || !props.onAnswer) return;

    const payload: Record<string, string> = {};

    for (const input of visibleInputs) {
      const value = fieldValues[input.name]?.trim();
      if (value) payload[input.name] = value;
    }

    props.onAnswer(formatStructuredAnswer(payload, fieldLabels));
  };

  const startDatePick = () => {
    if (props.disabled) return;

    const suggested = askUser.options?.find(
      (option) => option.value !== SELECT_DATE_VALUE,
    )?.value;

    if (suggested) {
      for (const input of dateLikeInputs) {
        handleFieldChange(input.name, suggested);
      }
    }

    setPickingDate(true);
  };

  return (
    <div className="border-border/50 mt-2 space-y-2 border-t pt-2">
      <div className="text-foreground text-[13px] font-medium leading-snug">
        {askUser.question}
      </div>
      {askUser.reason ? (
        <div className="text-muted-foreground text-[11px] leading-relaxed">
          {askUser.reason}
        </div>
      ) : null}
      {showLegacyOptions || showConfirmOptions ? (
        <div className="flex flex-wrap gap-1.5">
          {askUser.options?.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-[11px]"
              disabled={props.disabled}
              onClick={() => {
                if (option.value === SELECT_DATE_VALUE) {
                  startDatePick();
                  return;
                }

                // Keep ISO for the model; bubble formats it for people.
                if (looksLikeIsoDateTime(option.value)) {
                  const label = option.label.trim() || "Yes";
                  props.onAnswer?.(`${label} - ${option.value.trim()}`);
                  return;
                }

                props.onAnswer?.(
                  formatLabeledAskUserValue(option.value, option.label),
                );
              }}
            >
              {option.label}
            </Button>
          ))}
        </div>
      ) : null}
      {showStructuredInputs ? (
        <div className="space-y-2">
          {visibleInputs.map((input) => (
            <StructuredInputField
              key={input.name}
              input={input}
              value={fieldValues[input.name] ?? ""}
              required={Boolean(confirmWithDatePicker || input.required)}
              disabled={props.disabled}
              onFieldChange={handleFieldChange}
              renderInput={props.renderInput}
            />
          ))}
          <Button
            type="button"
            size="sm"
            className="h-7 text-[11px]"
            disabled={props.disabled || !structuredComplete}
            onClick={submitStructured}
          >
            {t("ai.askUserSubmit")}
          </Button>
        </div>
      ) : null}
      {showLegacyCustom ? (
        <div className="flex items-center gap-1.5">
          <input
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder={t("ai.askUserCustomPlaceholder")}
            disabled={props.disabled}
            className="border-input bg-background h-7 min-w-0 flex-1 rounded-md border px-2 text-[11px]"
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();

                if (!custom.trim() || props.disabled) return;

                props.onAnswer?.(custom);
              }
            }}
          />
          <Button
            type="button"
            size="sm"
            className="h-7 text-[11px]"
            disabled={props.disabled || !custom.trim()}
            onClick={() => props.onAnswer?.(custom)}
          >
            {t("ai.askUserSubmit")}
          </Button>
        </div>
      ) : null}
      {!hideActions && !askUser.required && props.onSkip ? (
        <AiActionLink disabled={props.disabled} onClick={props.onSkip}>
          {t("ai.askUserSkip")}
        </AiActionLink>
      ) : null}
    </div>
  );
}
