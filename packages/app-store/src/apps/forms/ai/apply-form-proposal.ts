import type { AvoProposal } from "@hacado/ai-avo/contracts";
import type { UseFormReturn } from "react-hook-form";
import type { FormUpdateModel } from "../models";
import {
  CreateFormResponseActionType,
  DeleteFormActionType,
  SetFormArchivedActionType,
  UpdateFormResponseActionType,
} from "../models";
import type { FormAiProposal } from "./schema";

const SKIPPED_FORM_FILL_ACTIONS = new Set<string>([
  SetFormArchivedActionType,
  DeleteFormActionType,
  CreateFormResponseActionType,
  UpdateFormResponseActionType,
]);

export type ApplyFormProposalInput = {
  form: UseFormReturn<FormUpdateModel>;
  isArchived: boolean;
};

function isAvoProposal(
  proposal: AvoProposal | FormAiProposal,
): proposal is AvoProposal {
  return "kind" in proposal && "payload" in proposal;
}

function asFormFields(
  proposal: AvoProposal | FormAiProposal,
): Partial<FormAiProposal> {
  if (!isAvoProposal(proposal)) {
    return proposal;
  }

  const payload = proposal.payload;
  if (!payload || typeof payload !== "object") return {};

  const record = payload as Record<string, unknown>;
  const action = typeof record.action === "string" ? record.action : "";
  if (SKIPPED_FORM_FILL_ACTIONS.has(action)) return {};

  const form = record.form;
  if (form && typeof form === "object" && !Array.isArray(form)) {
    return form as Partial<FormAiProposal>;
  }

  return record as Partial<FormAiProposal>;
}

export function applyFormProposalToForm(
  input: ApplyFormProposalInput,
  proposal: AvoProposal | FormAiProposal,
) {
  const fields = asFormFields(proposal);
  const { form, isArchived } = input;

  if (typeof fields.name === "string") {
    form.setValue("name", fields.name, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  if (isArchived) return;

  if (fields.notifications) {
    form.setValue("notifications", fields.notifications, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  if (typeof fields.requireCustomerId === "boolean") {
    form.setValue("requireCustomerId", fields.requireCustomerId, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  if (fields.fields) {
    form.setValue("fields", fields.fields, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }
}

export function applyFormAvoFormFill(
  input: ApplyFormProposalInput,
  proposal: AvoProposal,
) {
  applyFormProposalToForm(input, proposal);
}
