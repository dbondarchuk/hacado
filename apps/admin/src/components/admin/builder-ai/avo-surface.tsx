"use client";

import { builderKindToAvoSurface, useAvoSurface } from "@/components/admin/avo";
import type { AvoContextAttachment } from "@hacado/ai-avo/contracts";
import type {
  BuilderDocumentSettings,
  BuilderKind,
} from "@hacado/ai-builder-core/client";
import { usePathname } from "next/navigation";
import { useBuilderAIStore } from "./store";

function resolveBuilderAttachable(
  builder: BuilderKind,
): AvoContextAttachment | null {
  if (builder === "text-message") return null;

  const { selectedBlockId, selectedBlockType, attachedBlock } =
    useBuilderAIStore.getState();

  if (attachedBlock && attachedBlock.id === selectedBlockId) {
    return {
      kind: "builder-block",
      id: attachedBlock.id,
      label: attachedBlock.label,
      data: { type: attachedBlock.type },
    };
  }

  if (!selectedBlockId) return null;

  return {
    kind: "builder-block",
    id: selectedBlockId,
    label: selectedBlockType || selectedBlockId,
    data: { type: selectedBlockType || "Unknown" },
  };
}

export function BuilderAvoSurface(props: {
  builder: BuilderKind;
  documentId?: string;
  documentSettings?: BuilderDocumentSettings;
}) {
  const pathname = usePathname() ?? "/dashboard";
  const surface = builderKindToAvoSurface(props.builder);
  const selectedBlockId = useBuilderAIStore((state) => state.selectedBlockId);
  const selectedBlockType = useBuilderAIStore(
    (state) => state.selectedBlockType,
  );

  const attachedBlock = useBuilderAIStore((state) => state.attachedBlock);

  useAvoSurface(
    {
      surface,
      getContext: () => ({
        route: pathname,
        surface,
        entityType: "builder-document",
        entityId: props.documentId ?? null,
        mode: props.documentId ? "edit" : "create",
        summary: props.documentSettings
          ? {
              ...(props.documentSettings.subject
                ? { title: String(props.documentSettings.subject) }
                : {}),
              ...(props.documentSettings.title
                ? { title: String(props.documentSettings.title) }
                : {}),
              ...(props.documentSettings.value !== undefined
                ? {
                    bodyPreview: String(props.documentSettings.value).slice(
                      0,
                      120,
                    ),
                  }
                : {}),
            }
          : undefined,
      }),
      getAttachable: () => resolveBuilderAttachable(props.builder),
      focusAttachment: (attachment) => {
        if (attachment.kind !== "builder-block") return;

        useBuilderAIStore.getState().focusBlock(attachment.id);
      },
      fillForm: async (proposal) => {
        const payload = proposal.payload;

        if (!payload || typeof payload !== "object") return;

        useBuilderAIStore
          .getState()
          .applyDocumentSettings(payload as Partial<BuilderDocumentSettings>, {
            preserveSlug:
              "slug" in payload && payload.slug !== undefined
                ? true
                : undefined,
          });
      },
      browserAction: async (action, apply) => {
        const handler = useBuilderAIStore.getState().surfaceBrowserAction;
        if (!handler) throw new Error("Builder is not ready");

        await handler(action, apply);
      },
      runTurn: async (input) => {
        const turn = useBuilderAIStore.getState().surfaceRunTurn;

        if (!turn) {
          return {
            status: "error" as const,
            message: "Builder AI is not ready",
          };
        }

        return turn(input);
      },
    },
    [
      props.builder,
      props.documentId,
      props.documentSettings,
      pathname,
      selectedBlockId,
      selectedBlockType,
      attachedBlock,
    ],
  );

  return null;
}
