"use client";

import type {
  AvoContextSummary,
  AvoProposal,
  AvoSurfaceMode,
} from "@hacado/ai-avo/contracts";
import { usePathname } from "next/navigation";
import { useRef, type DependencyList } from "react";
import { useAvoSurface } from "./use-avo-surface";

export type UseAvoFormSurfaceInput = {
  surface: string;
  entityType: string;
  entityId?: string | null;
  mode: AvoSurfaceMode;
  /** Live draft fields already on the form (ids, names, prices, …). */
  getSummary: () => AvoContextSummary;
  fillForm?: (proposal: AvoProposal) => void | Promise<void>;
};

/**
 * Register an Avo surface for a create/edit resource form with live draft
 * summary so the model does not re-ask for values already selected.
 */
export function useAvoFormSurface(
  input: UseAvoFormSurfaceInput,
  deps: DependencyList = [],
) {
  const pathname = usePathname() ?? "/dashboard";
  const inputRef = useRef(input);
  inputRef.current = input;

  useAvoSurface(
    {
      surface: input.surface,
      getContext: () => {
        const current = inputRef.current;

        return {
          route: pathname,
          surface: current.surface,
          entityType: current.entityType,
          entityId: current.entityId ?? null,
          mode: current.mode,
          summary: current.getSummary(),
        };
      },
      ...(input.fillForm
        ? {
            fillForm: (proposal: AvoProposal) => {
              const fill = inputRef.current.fillForm;
              if (!fill) throw new Error("Form is unavailable");

              return fill(proposal);
            },
          }
        : {}),
    },
    [
      pathname,
      input.surface,
      input.entityType,
      input.entityId,
      input.mode,
      ...deps,
    ],
  );
}

/** Apply string/number/boolean payload keys onto a react-hook-form setValue. */
export function applyProposalFieldsToForm(
  setValue: (name: string, value: unknown, options?: object) => void,
  record: Record<string, unknown>,
  keys: string[],
) {
  for (const key of keys) {
    const value = record[key];

    if (value === undefined || value === null) continue;

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      setValue(key, value, { shouldDirty: true, shouldValidate: true });
    }
  }
}
