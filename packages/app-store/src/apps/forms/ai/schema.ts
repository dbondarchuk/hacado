import type { AvoProposal } from "@hacado/ai-avo/contracts";
import type { AskUserRequest } from "@hacado/types/ai";
import * as z from "zod";
import {
  formSchemaBase,
  formsFieldsSchema,
  formsNotificationSchema,
  type FormUpdateModel,
} from "../models";

/** Structured model output for form AI proposals. Partial: omitted keys stay as they are. */
export const formAiProposalSchema = z.object({
  name: z.string().min(1).max(64).optional(),
  notifications: formsNotificationSchema.optional(),
  requireCustomerId: z.boolean().optional(),
  fields: formsFieldsSchema.optional(),
  summary: z.string().max(500).optional(),
});

export type FormAiProposal = z.infer<typeof formAiProposalSchema>;

export type FormAiDraftContext = {
  name?: string;
  notifications?: {
    enabled?: boolean;
    email?: string;
  };
  requireCustomerId?: boolean;
  fields?: unknown[];
  isArchived?: boolean;
};

export type FormAiRunResult =
  | {
      status: "completed";
      proposal: FormAiProposal;
      relatedProposals?: AvoProposal[];
    }
  | {
      status: "waiting_for_user";
      askUser: AskUserRequest;
      text?: string;
      relatedProposals?: AvoProposal[];
    };

export function parseFormAiProposalText(text: string): FormAiProposal {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)```$/m.exec(trimmed);
  const raw = (fenced?.[1] ?? trimmed).trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) {
      throw new Error("forms_ai_invalid_json");
    }

    parsed = JSON.parse(raw.slice(start, end + 1));
  }

  return formAiProposalSchema.parse(parsed);
}

/** Normalize a process-API response. */
export function normalizeFormAiProposal(value: unknown): FormAiProposal {
  return formAiProposalSchema.parse(value);
}

export function mergeFormAiProposal(
  draft: FormAiDraftContext,
  proposal: FormAiProposal,
) {
  return {
    name: proposal.name ?? draft.name ?? "",
    notifications: proposal.notifications ?? draft.notifications,
    requireCustomerId:
      proposal.requireCustomerId ?? draft.requireCustomerId ?? false,
    fields: proposal.fields ?? draft.fields ?? [],
  };
}

export function formatFormSchemaIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 12)
    .map((issue) => {
      const path = issue.path.length ? issue.path.join(".") : "(form)";
      return `${path}: ${issue.message}`;
    })
    .join("\n");
}

export function validateMergedForm(
  draft: FormAiDraftContext,
  proposal: FormAiProposal,
): { ok: true; form: FormUpdateModel } | { ok: false; issues: string } {
  const parsed = formSchemaBase.safeParse(mergeFormAiProposal(draft, proposal));

  if (!parsed.success) {
    return { ok: false, issues: formatFormSchemaIssues(parsed.error) };
  }

  return { ok: true, form: parsed.data };
}
