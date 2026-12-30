"use client";

import { useI18n } from "@hacado/i18n/client";
import { UploadedFile } from "@hacado/types/assets";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Input, inputVariants } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddonClasses,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import { toast } from "@hacado/ui/sonner";
import {
  FAVICON_MIN_SIZE,
  isSvgFaviconSource,
  probeImageDimensions,
  type FaviconConstraintErrorCode,
} from "@hacado/utils/favicon";
import { VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import React from "react";
import { AssetSelectorDialog } from "./assets-selector-dialog";

export type AssetImageConstraints = {
  square?: boolean;
  minSize?: number;
};

export type AssetSelectorInputProps = {
  value?: string | null;
  id?: string;
  onChange?: (value: string, label?: string) => void;
  onAssetSelected?: (asset: UploadedFile) => void;
  onBlur?: () => void;
  accept?: string;
  fullUrl?: boolean;
  onlyAssets?: boolean;
  allowPrivate?: boolean;
  disabled?: boolean;
  disabledInput?: boolean;
  placeholder?: string;
  className?: string;
  imageConstraints?: AssetImageConstraints;
  onConstraintError?: (code: FaviconConstraintErrorCode) => void;
  onOpenChange?: (open: boolean) => void;
  portalContainer?: React.ComponentProps<
    typeof AssetSelectorDialog
  >["portalContainer"];
} & VariantProps<typeof inputVariants>;

const isAbsoluteUrl = (url: string) => /^https?:\/\//i.test(url);

function parseAcceptList(accept?: string): string[] | undefined {
  if (!accept) {
    return undefined;
  }

  const parts = accept
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  return parts.length ? parts : undefined;
}

export const AssetSelectorInput: React.FC<AssetSelectorInputProps> = ({
  value,
  onBlur,
  onChange,
  onAssetSelected,
  accept,
  placeholder,
  disabled,
  disabledInput,
  fullUrl,
  onlyAssets,
  allowPrivate = false,
  className,
  imageConstraints,
  onConstraintError,
  onOpenChange,
  portalContainer,
  ...rest
}) => {
  const t = useI18n("ui");
  const [open, setIsOpen] = React.useState(false);
  const acceptList = React.useMemo(() => parseAcceptList(accept), [accept]);
  const setOpen = (value: boolean) => {
    setIsOpen(value);
    onOpenChange?.(value);
  };

  const reportConstraintError = (code: FaviconConstraintErrorCode) => {
    toast.error(
      t(`assetSelector.constraintErrors.${code}`, {
        minSize: imageConstraints?.minSize ?? FAVICON_MIN_SIZE,
      }),
    );

    onConstraintError?.(code);
  };

  const validateCandidate = async (candidate: {
    url: string;
    mimeType?: string | null;
    filename?: string | null;
  }): Promise<boolean> => {
    if (!imageConstraints?.square && imageConstraints?.minSize == null) {
      return true;
    }

    if (
      isSvgFaviconSource({
        url: candidate.url,
        mimeType: candidate.mimeType,
        filename: candidate.filename,
      })
    ) {
      return true;
    }

    const dimensions = await probeImageDimensions(candidate.url);
    if (!dimensions) {
      reportConstraintError("unreadable");
      return false;
    }

    if (imageConstraints.square && dimensions.width !== dimensions.height) {
      reportConstraintError("not_square");
      return false;
    }

    const minSize = imageConstraints.minSize;
    if (
      minSize != null &&
      Math.min(dimensions.width, dimensions.height) < minSize
    ) {
      reportConstraintError("too_small");
      return false;
    }

    return true;
  };

  const select = async (asset: UploadedFile) => {
    const nextValue =
      fullUrl || asset.source !== "assets"
        ? asset.url
        : `/assets/${asset.filename}`;

    const ok = await validateCandidate({
      url: nextValue,
      mimeType: asset.mimeType,
      filename: asset.filename,
    });

    if (!ok) {
      return;
    }

    onChange?.(nextValue, asset.filename);
    onAssetSelected?.(asset);
    onBlur?.();
  };

  const handleBlur = async () => {
    const current = value?.trim();
    if (
      current &&
      (imageConstraints?.square || imageConstraints?.minSize != null)
    ) {
      await validateCandidate({ url: current });
    }

    onBlur?.();
  };

  return (
    <InputGroup className={className}>
      <AssetSelectorDialog
        accept={acceptList}
        onlyAssets={onlyAssets}
        allowPrivate={allowPrivate}
        isOpen={open}
        close={() => setOpen(false)}
        portalContainer={portalContainer}
        onSelected={(asset) => {
          void select(asset);
        }}
      />
      <InputGroupInput className="relative">
        <Input
          disabled={disabled || disabledInput}
          placeholder={placeholder}
          {...rest}
          className={cn(InputGroupInputClasses(), value ? "pr-8" : undefined)}
          value={value ?? undefined}
          onChange={(e) => onChange?.(e.target.value)}
          onBlur={() => {
            void handleBlur();
          }}
        />
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("common.clear")}
            className="absolute end-1 top-1/2 size-6 -translate-y-1/2"
            disabled={disabled}
            onClick={() => {
              onChange?.("");
              onBlur?.();
            }}
          >
            <X className="size-3.5 text-muted-foreground" />
          </Button>
        ) : null}
      </InputGroupInput>
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        className={InputGroupAddonClasses({ h: rest.h })}
        onClick={() => setOpen(true)}
      >
        {t("form.select")}
      </Button>
    </InputGroup>
  );
};
