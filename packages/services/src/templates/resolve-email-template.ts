import { renderToStaticMarkup } from "@hacado/email-builder/static";
import type { StylingConfiguration } from "@hacado/types/configuration/styling";
import { TemplatesTemplate } from "@hacado/types/templates";
import { resolveEmailBrandColors } from "@hacado/utils/email-brand-colors";
import { templateSafeWithError } from "@hacado/utils/string";

export type ResolvedEmailTemplate = {
  subject: string;
  // Email-builder document tree (same shape as Template.value for type email).
  value: any;
};

export type TemplatesLookup = {
  getTemplate(
    id: string,
  ): Promise<{ type: string; subject?: string; value?: any } | null>;
};

/** Resolve a custom DB email template when `templateId` is set, else the built-in. */
export async function resolveEmailTemplate(
  templatesService: TemplatesLookup,
  templateId: string | undefined,
  builtin: TemplatesTemplate,
): Promise<ResolvedEmailTemplate> {
  if (templateId) {
    const stored = await templatesService.getTemplate(templateId);

    if (stored?.type === "email" && typeof stored.subject === "string") {
      return {
        subject: stored.subject,
        value: stored.value,
      };
    }
  }

  if (builtin.type !== "email") {
    throw new Error("Built-in email template must have type email");
  }

  return {
    subject: builtin.subject,
    value: builtin.value,
  };
}

export async function renderResolvedEmailTemplate(
  resolved: ResolvedEmailTemplate,
  args: Record<string, unknown>,
  styling?: StylingConfiguration | null,
): Promise<{ subject: string; body: string }> {
  const renderArgs = {
    ...args,
    colors:
      args.colors && typeof args.colors === "object"
        ? args.colors
        : resolveEmailBrandColors(styling),
  };

  const subject = templateSafeWithError(resolved.subject, renderArgs, true);
  const body = await renderToStaticMarkup({
    document: resolved.value,
    args: renderArgs,
  });

  return { subject, body };
}
