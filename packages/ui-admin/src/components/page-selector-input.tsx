"use client";

import { useI18n } from "@hacado/i18n/client";
import { PageListModelWithUrl } from "@hacado/types/pages";
import { Button } from "@hacado/ui/button";
import { Input, inputVariants } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddonClasses,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import { VariantProps } from "class-variance-authority";
import React from "react";
import { PageSelectorDialog } from "./page-selector-dialog";

export type PageSelectorInputProps = {
  value?: string | null;
  onChange?: (value: string, label?: string) => void;
  onBlur?: () => void;
  fullUrl?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
} & VariantProps<typeof inputVariants>;

export const PageSelectorInput: React.FC<PageSelectorInputProps> = ({
  value,
  onBlur,
  onChange,
  placeholder,
  disabled,
  fullUrl,
  className,
  ...rest
}) => {
  const t = useI18n("ui");
  const [open, setIsOpen] = React.useState(false);

  const select = (page: PageListModelWithUrl) => {
    onChange?.(fullUrl ? page.url : `/${page.slug}`, page.title);
    onBlur?.();
  };

  const openDialog = () => {
    setIsOpen(true);
  };

  return (
    <InputGroup className={className}>
      <PageSelectorDialog
        isOpen={open}
        close={() => setIsOpen(false)}
        onSelected={select}
      />
      <InputGroupInput>
        <Input
          disabled={disabled}
          placeholder={placeholder}
          {...rest}
          className={InputGroupInputClasses()}
          value={value ?? undefined}
          onChange={(e) => {
            onChange?.(e.target.value);
          }}
          onBlur={onBlur}
        />
      </InputGroupInput>
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        size={rest.h}
        className={InputGroupAddonClasses({ h: rest.h })}
        onClick={openDialog}
      >
        {t("form.select")}
      </Button>
    </InputGroup>
  );
};
