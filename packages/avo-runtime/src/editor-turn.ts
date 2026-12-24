import {
  AVO_SSE_ASK_USER,
  AVO_SSE_DELTA,
  AVO_SSE_MEDIA,
  AVO_SSE_PROGRESS,
  editorDraftWasPatched,
  runWithAvoAgentDeps,
  type AvoAgentToolDeps,
  type AvoChatResult,
  type AvoProposal,
} from "@hacado/ai-avo";
import { isAvoEditorForApp } from "@hacado/app-store/avo-editor-surfaces";
import type { AskUserRequest } from "@hacado/types/ai";
import { isAppProcessStream } from "@hacado/types/apps";
import { memberEventSource } from "@hacado/types/events";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { randomUUID } from "node:crypto";
import { assertCanAccessConnectedApp } from "./app-access";
import type { AvoEditorTaskInput } from "./chat-task";

export function continueEditorTurn(
  payload: AvoEditorTaskInput,
  question: string,
  answer: string,
  imageKeys?: string[],
): AvoEditorTaskInput {
  return {
    ...payload,
    imageKeys,
    request: {
      ...payload.request,
      request: {
        ...payload.request.request,
        instruction: `${String(payload.request.request.instruction ?? "")}\n\n${question}\n${answer}`,
      },
    },
  };
}

export async function runBackgroundEditorTurn(input: {
  editor: AvoEditorTaskInput["request"];
  services: IServicesContainer;
  user: SessionUser;
  taskId: string;
  applyLabel: string;
  agentDeps: AvoAgentToolDeps;
  signal: AbortSignal;
  onEvent: (type: string, data: unknown) => void;
}): Promise<{ result: AvoChatResult; needsBrowser: boolean }> {
  const { editor, services, user } = input;
  const app = await assertCanAccessConnectedApp(services, editor.appId, user);
  if (
    !isAvoEditorForApp(editor.surface, app.name) ||
    app.status !== "connected"
  ) {
    throw new Error("Editor app is unavailable");
  }

  const request = new Request("http://localhost/ai/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-avo-request-id": input.taskId,
    },
    body: JSON.stringify(editor.request),
  });

  const generated = (await runWithAvoAgentDeps(input.agentDeps, async () => {
    const stream = await services.connectedAppsService.processAdminCall(
      editor.appId,
      ["ai", "generate"],
      request,
      user,
      memberEventSource(user.memberId),
    );

    if (!isAppProcessStream(stream)) {
      throw new Error("Editor generation is unavailable");
    }

    return stream.run({
      signal: input.signal,
      emit: (type, data) => {
        if (type.endsWith(".progress")) {
          input.onEvent(AVO_SSE_PROGRESS, {
            ...(data as object),
            stepPhase: (data as { stepPhase?: string })?.stepPhase ?? "start",
          });
        } else if (type.endsWith(".delta")) input.onEvent(AVO_SSE_DELTA, data);
        else if (type.endsWith(".media")) input.onEvent(AVO_SSE_MEDIA, data);
        else if (type.endsWith(".ask-user")) {
          input.onEvent(AVO_SSE_ASK_USER, data);
        }
      },
    });
  })) as {
    status: "completed" | "waiting_for_user";
    text?: string;
    summary?: string;
    askUser?: AskUserRequest;
    proposal?: Record<string, unknown>;
    relatedProposals?: AvoProposal[];
  };

  if (generated.status === "waiting_for_user") {
    if (!generated.askUser) throw new Error("Editor question is missing");

    return {
      needsBrowser: false,
      result: {
        status: "waiting_for_user",
        askUser: generated.askUser,
        text: generated.text,
        proposals: generated.relatedProposals,
      },
    };
  }

  if (generated.status !== "completed") {
    throw new Error("Editor generation failed");
  }

  const changed = editorDraftWasPatched(generated.proposal);
  const summary =
    typeof generated.proposal?.summary === "string"
      ? generated.proposal.summary
      : generated.summary;

  if (!summary?.trim() && !changed && !generated.relatedProposals?.length) {
    throw new Error("Editor task returned an empty response");
  }

  return {
    needsBrowser: changed,
    result: {
      status: "completed",
      text: summary?.trim() || input.applyLabel,
      proposals: [
        ...(changed
          ? [
              {
                id: randomUUID(),
                kind: "generic" as const,
                title: input.applyLabel,
                payload: {
                  avoEditorAction: {
                    appId: editor.appId,
                    surface: editor.surface,
                    snapshot: editor.snapshot,
                    proposal: generated.proposal,
                  },
                },
              },
            ]
          : []),
        ...(generated.relatedProposals ?? []),
      ],
    },
  };
}
