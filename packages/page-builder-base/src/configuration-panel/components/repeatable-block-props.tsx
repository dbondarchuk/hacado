"use client";

import {
  useBlock,
  useDispatchAction,
  useEnableRepeatable,
  useInspectBlockId,
} from "@hacado/builder/editor";
import { REPEATABLE_ITEM_NAME_REGEX } from "@hacado/builder/helpers";
import { TextInput } from "@hacado/builder/inputs";
import type { BlockRepeatable } from "@hacado/builder/types";
import { useI18n } from "@hacado/i18n/client";
import { cn } from "@hacado/ui/cn";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@hacado/ui/collapsible";
import { ChevronRight, Repeat2 } from "lucide-react";
import { useState } from "react";
import { RawNumberInput } from "../../style-inputs";

const withSlice = (
  current: BlockRepeatable | undefined,
  patch: Partial<BlockRepeatable>,
): BlockRepeatable | undefined => {
  const value = patch.value ?? current?.value ?? "";
  if (!value) return undefined;

  const next: BlockRepeatable = {
    value,
    itemName: (patch.itemName ?? current?.itemName) || "item",
  };

  const skip = "skip" in patch ? patch.skip : current?.skip;
  const take = "take" in patch ? patch.take : current?.take;
  if (typeof skip === "number") next.skip = skip;
  if (typeof take === "number") next.take = take;
  return next;
};

export const RepeatableBlockProps = () => {
  const t = useI18n("builder");
  const enableRepeatable = useEnableRepeatable();
  const inspectBlockId = useInspectBlockId();
  const block = useBlock(inspectBlockId);
  const dispatchAction = useDispatchAction();
  const [isOpen, setIsOpen] = useState(false);

  if (!enableRepeatable || !inspectBlockId) return null;

  const repeatable = block?.repeatable;
  const itemNameInvalid =
    !!repeatable?.itemName &&
    !REPEATABLE_ITEM_NAME_REGEX.test(repeatable.itemName);

  const setRepeatable = (next: BlockRepeatable | undefined) => {
    dispatchAction({
      type: "set-block-repeatable",
      value: { blockId: inspectBlockId, repeatable: next },
    });
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger className="flex flex-row justify-between w-full items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
        <div className="flex items-center gap-2">
          <Repeat2 className="h-4 w-4" />
          {t("pageBuilder.repeatable.title")}
        </div>
        <ChevronRight
          className={cn("size-4 transition-transform", isOpen && "rotate-90")}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 pt-2">
        <TextInput
          label={t("pageBuilder.repeatable.value")}
          helperText={t("pageBuilder.repeatable.valueHelperText")}
          defaultValue={repeatable?.value ?? ""}
          onChange={(value) => {
            setRepeatable(withSlice(repeatable, { value }));
          }}
        />
        <TextInput
          label={t("pageBuilder.repeatable.itemName")}
          helperText={t("pageBuilder.repeatable.itemNameHelperText")}
          defaultValue={repeatable?.itemName ?? ""}
          onChange={(itemName) => {
            if (!repeatable?.value) return;

            setRepeatable(
              withSlice(repeatable, { itemName: itemName || "item" }),
            );
          }}
        />
        {itemNameInvalid ? (
          <p className="text-xs text-destructive">
            {t("pageBuilder.repeatable.itemNameInvalid")}
          </p>
        ) : null}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("pageBuilder.repeatable.skip")}
          </label>
          <p className="text-xs text-muted-foreground">
            {t("pageBuilder.repeatable.skipHelperText")}
          </p>
          <RawNumberInput
            iconLabel={<></>}
            value={repeatable?.skip ?? null}
            setValue={(value: number | null) => {
              if (!repeatable?.value) return;

              setRepeatable(
                withSlice(repeatable, { skip: value ?? undefined }),
              );
            }}
            step={1}
            min={0}
            options={[0, 1, 5, 10]}
            nullable
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t("pageBuilder.repeatable.take")}
          </label>
          <p className="text-xs text-muted-foreground">
            {t("pageBuilder.repeatable.takeHelperText")}
          </p>
          <RawNumberInput
            iconLabel={<></>}
            value={repeatable?.take ?? null}
            setValue={(value: number | null) => {
              if (!repeatable?.value) return;

              setRepeatable(
                withSlice(repeatable, { take: value ?? undefined }),
              );
            }}
            step={1}
            min={0}
            options={[1, 3, 5, 10]}
            nullable
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};
