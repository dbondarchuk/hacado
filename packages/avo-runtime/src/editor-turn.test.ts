import { createAppProcessStream } from "@hacado/types/apps";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { AvoEditorTaskInput } from "./chat-task";
import { continueEditorTurn, runBackgroundEditorTurn } from "./editor-turn";

const user = {
  id: "user",
  organizationId: "org",
  memberId: "member",
  role: "owner",
} as SessionUser;

const agentDeps = {
  listAgents: async () => [],
  runAgent: async () => ({ status: "error" as const, message: "unused" }),
};

test("each editor runs its existing generator in the worker and saves a proposed browser action", async () => {
  for (const [surface, appName] of [
    ["blog", "blog"],
    ["forms", "forms"],
    ["appointment-reminders", "appointment-reminders"],
    ["gift-card-design", "gift-card-studio"],
  ] as const) {
    const events: string[] = [];
    let requestBody: unknown;
    const services = {
      teamService: {
        getActiveMembers: async () => [{ _id: "member", role: "owner" }],
      },
      connectedAppsService: {
        getAppMetadata: () => ({ target: "company" }),
        getAppStatus: async () => ({
          _id: "app",
          name: appName,
          status: "connected",
          memberId: "member",
        }),
        processAdminCall: async (
          _id: string,
          route: string[],
          request: Request,
        ) => {
          assert.deepEqual(route, ["ai", "generate"]);
          requestBody = await request.json();
          return createAppProcessStream(async ({ emit }) => {
            emit(`${appName}-ai.progress`, { label: "Working" });
            emit(`${appName}-ai.delta`, { text: "Drafting" });
            return {
              status: "completed",
              proposal: { title: "Draft", summary: "Ready" },
            };
          });
        },
      },
    } as unknown as IServicesContainer;

    const snapshot = { id: null, draft: { title: "Original" } };
    const response = await runBackgroundEditorTurn({
      editor: {
        appId: "app",
        surface,
        request: { actionId: "custom_instruction", instruction: "Draft" },
        snapshot,
      },
      services,
      user,
      taskId: "task",
      applyLabel: "Ready to apply",
      agentDeps,
      signal: new AbortController().signal,
      onEvent: (event) => events.push(event),
    });

    assert.deepEqual(requestBody, {
      actionId: "custom_instruction",
      instruction: "Draft",
    });

    assert.deepEqual(events, ["avo.progress", "avo.delta"]);
    assert.equal(response.needsBrowser, true);
    assert.equal(response.result.status, "completed");
    if (response.result.status !== "completed") {
      throw new Error("Unexpected result");
    }

    assert.deepEqual(response.result.proposals?.[0]?.payload.avoEditorAction, {
      appId: "app",
      surface,
      snapshot,
      proposal: { title: "Draft", summary: "Ready" },
    });
  }
});

test("editor questions pause without proposing browser changes", async () => {
  const services = {
    teamService: { getActiveMembers: async () => [] },
    connectedAppsService: {
      getAppMetadata: () => ({ target: "company" }),
      getAppStatus: async () => ({
        _id: "app",
        name: "blog",
        status: "connected",
        memberId: "member",
      }),
      processAdminCall: async () =>
        createAppProcessStream(async () => ({
          status: "waiting_for_user",
          askUser: {
            question: "Which topic?",
            reason: "",
            required: true,
            kind: "clarification",
          },
        })),
    },
  } as unknown as IServicesContainer;

  const response = await runBackgroundEditorTurn({
    editor: { appId: "app", surface: "blog", request: {}, snapshot: {} },
    services,
    user,
    taskId: "task",
    applyLabel: "Apply",
    agentDeps,
    signal: new AbortController().signal,
    onEvent: () => {},
  });

  assert.equal(response.needsBrowser, false);
  assert.equal(response.result.status, "waiting_for_user");
});

test("an inaccessible or mismatched editor cannot run", async () => {
  let invoked = false;
  const services = {
    teamService: { getActiveMembers: async () => [] },
    connectedAppsService: {
      getAppMetadata: () => ({ target: "company" }),
      getAppStatus: async () => ({
        _id: "app",
        name: "forms",
        status: "connected",
        memberId: "member",
      }),
      processAdminCall: async () => {
        invoked = true;
      },
    },
  } as unknown as IServicesContainer;

  await assert.rejects(
    runBackgroundEditorTurn({
      editor: { appId: "app", surface: "blog", request: {}, snapshot: {} },
      services,
      user,
      taskId: "task",
      applyLabel: "Apply",
      agentDeps,
      signal: new AbortController().signal,
      onEvent: () => {},
    }),
  );

  assert.equal(invoked, false);
});

test("an answer resumes the same editor draft with the question and answer", () => {
  const payload: AvoEditorTaskInput = {
    kind: "app_editor",
    user,
    request: {
      appId: "app",
      surface: "blog",
      request: { actionId: "generate_post", instruction: "Write a post" },
      snapshot: { postId: null, draft: { title: "Original" } },
    },
    challengeText: { question: "", reason: "", label: "" },
    applyLabel: "Apply",
  };

  const next = continueEditorTurn(payload, "Which topic?", "Gardening", [
    "image",
  ]);

  assert.equal(
    next.request.request.instruction,
    "Write a post\n\nWhich topic?\nGardening",
  );

  assert.deepEqual(next.request.snapshot, payload.request.snapshot);
  assert.deepEqual(next.imageKeys, ["image"]);
  assert.equal(payload.request.request.instruction, "Write a post");
});
