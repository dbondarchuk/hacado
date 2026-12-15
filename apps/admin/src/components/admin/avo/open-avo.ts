"use client";

import type {
  AvoContext,
  AvoContextAttachment,
} from "@hacado/ai-avo/contracts";
import type { BuilderKind } from "@hacado/ai-builder-core/client";
import { requestOpenAvo, type OpenAvoDetail } from "@hacado/ui-admin-kit/ai";

export function openAvo(detail: OpenAvoDetail) {
  requestOpenAvo(detail);
}

export function builderKindToAvoSurface(builder: BuilderKind): string {
  switch (builder) {
    case "page":
    case "footer":
      return "page-builder";
    case "email":
      return "email-builder";
    case "text-message":
      return "text-message-builder";
    default:
      return "page-builder";
  }
}

export function openBuilderAvo(input: {
  builder: BuilderKind;
  documentId?: string;
  route?: string;
  prompt?: string;
  actionId?: string;
  autoSubmit?: boolean;
  attachment?: AvoContextAttachment | null;
}) {
  const route =
    input.route ??
    (typeof window !== "undefined" ? window.location.pathname : "/dashboard");

  const context: AvoContext = {
    route,
    surface: builderKindToAvoSurface(input.builder),
    entityType: "builder-document",
    entityId: input.documentId ?? null,
    mode: input.documentId ? "edit" : "create",
    actionId: input.actionId,
  };

  requestOpenAvo({
    context,
    prompt: input.prompt,
    actionId: input.actionId,
    autoSubmit: input.autoSubmit,
    attachment: input.attachment,
  });
}
