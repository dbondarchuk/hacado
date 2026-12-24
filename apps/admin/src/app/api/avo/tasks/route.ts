import {
  getOrganizationIdAndSlug,
  getServicesContainer,
  getSession,
} from "@/app/utils";
import { assertCanAccessConnectedApp } from "@/lib/auth/app-access";
import { getInsightAccess } from "@/lib/avo/insight-access";
import type {
  AvoChatApiRequest,
  AvoChatResult,
} from "@hacado/ai-avo/contracts";
import {
  assertDocumentRevision,
  type BuilderAIChatRequest,
} from "@hacado/ai-builder-core";
import { checkRateLimit } from "@hacado/ai-core";
import { isAvoEditorForApp } from "@hacado/app-store/avo-editor-surfaces";
import { withCatalogTarget } from "@hacado/app-store/utils";
import { enqueueAvoChat } from "@hacado/avo-runtime/chat-queue";
import type {
  AvoBuilderTaskInput,
  AvoChatTaskInput,
  AvoEditorTaskInput,
} from "@hacado/avo-runtime/chat-task";
import { continueEditorTurn } from "@hacado/avo-runtime/editor-turn";
import {
  isAvoTaskCancellationRequested,
  requestAvoTaskCancellation,
} from "@hacado/avo-runtime/task-cancellation";
import {
  acknowledgeAvoBrowserAction,
  claimAvoBrowserAction,
  countUnseenAvoTasks,
  createAvoTask,
  dismissAvoBrowserAction,
  findAvoTaskForMessage,
  getAvoTask,
  listAvoTasks,
  markAvoTaskSeen,
  markAvoTasksSeen,
  transitionAvoTask,
} from "@hacado/avo-runtime/tasks";
import { getI18nAsync } from "@hacado/i18n/server";
import { getLoggerFactory } from "@hacado/logger";
import { insightFactValues } from "@hacado/types/avo-insights";
import { canInvokeAppProcess } from "@hacado/utils/app-access";
import { getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags: [Avo]
 * summary: List Avo tasks or get a task
 * description: Get a task by ID, find one by conversation and user message, or list the current user's tasks and unseen count.
 * parameters:
 *   - name: id
 *     in: query
 *     schema:
 *       type: string
 *   - name: conversationId
 *     in: query
 *     schema:
 *       type: string
 *     description: Used with userMessageId to find a task for a message.
 *   - name: userMessageId
 *     in: query
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: Task, matching task or null, or task list with unseen count.
 *   "401":
 *     description: Authentication required or organization mismatch.
 *   "404":
 *     description: Task not found.
 *   "500":
 *     description: Failed to load tasks.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/tasks")("GET");
  try {
    const user = (await getSession())?.user;
    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { organizationId } = await getOrganizationIdAndSlug();
    if (organizationId !== user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const owner = { organizationId, userId: user.id };
    const conversationId = request.nextUrl.searchParams.get("conversationId");
    const userMessageId = request.nextUrl.searchParams.get("userMessageId");
    if (conversationId && userMessageId) {
      const task = await findAvoTaskForMessage(
        owner,
        conversationId,
        userMessageId,
      );

      return NextResponse.json({
        task: task
          ? {
              _id: task._id,
              conversationId: task.conversationId,
              userMessageId: task.userMessageId,
              status: task.status,
            }
          : null,
      });
    }

    const id = request.nextUrl.searchParams.get("id");
    if (id) {
      const task = await getAvoTask(owner, id);
      if (!task) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }

      const {
        continuation: _continuation,
        pendingNotifications: _pendingNotifications,
        ...visible
      } = task;

      return NextResponse.json({ task: visible });
    }

    const [tasks, unseenCount] = await Promise.all([
      listAvoTasks(owner),
      countUnseenAvoTasks(owner),
    ]);

    return NextResponse.json({
      unseenCount,
      tasks: tasks.map(
        ({
          continuation: _continuation,
          pendingNotifications: _pendingNotifications,
          events: _events,
          ...task
        }) => task,
      ),
    });
  } catch (error) {
    unstable_rethrow(error);
    logger.error({ err: error }, "Failed to load Avo tasks");
    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}

/**
 * @openapi
 * tags: [Avo]
 * summary: Start or update an Avo task
 * description: Start a chat, builder, or editor task; answer or cancel a task; mark events seen; or manage browser actions. Required fields depend on the operation.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         properties:
 *           operation:
 *             type: string
 *             enum: [start, start_builder, start_editor, answer, cancel, seen, seen_many, claim_browser, ack_browser, dismiss_browser, continue_browser]
 *           id:
 *             type: string
 *             description: Task ID; required except for seen_many.
 *           conversationId:
 *             type: string
 *           userMessageId:
 *             type: string
 *           eventId:
 *             type: string
 *           revision:
 *             type: integer
 *           claimId:
 *             type: string
 *           message:
 *             type: string
 *           context:
 *             type: object
 *             additionalProperties: true
 *           history:
 *             type: array
 *             items: {}
 *           actionId:
 *             type: string
 *           imageKeys:
 *             type: array
 *             maxItems: 3
 *             items:
 *               type: string
 *           entries:
 *             type: array
 *             maxItems: 30
 *             items:
 *               type: object
 *               required: [id, eventId]
 *               properties:
 *                 id:
 *                   type: string
 *                 eventId:
 *                   type: string
 *           builderRequest:
 *             x-typescript-schema:
 *               module: "@hacado/ai-builder-core"
 *               export: BuilderAIChatRequest
 *             x-typescript-component: BuilderAIChatInput
 *           editorRequest:
 *             type: object
 *             additionalProperties: true
 * responses:
 *   "200":
 *     description: Task updated or existing task returned.
 *   "202":
 *     description: Task started.
 *   "400":
 *     description: Invalid request or operation data.
 *   "401":
 *     description: Authentication required or organization mismatch.
 *   "403":
 *     description: Access to the editor app is forbidden.
 *   "404":
 *     description: Task not found.
 *   "409":
 *     description: Task state or revision conflicts with the request.
 *   "429":
 *     description: Rate limit exceeded.
 *   "500":
 *     description: Failed to update the task.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/tasks")("POST");
  const schedule = async (job: Parameters<typeof enqueueAvoChat>[0]) => {
    const enqueue = enqueueAvoChat(job).catch((error) => {
      logger.warn(
        { err: error, taskId: job.taskId },
        "Task enqueue deferred to reconciliation",
      );
    });

    await Promise.race([
      enqueue,
      new Promise<void>((resolve) => setTimeout(resolve, 2000)),
    ]);
  };

  try {
    const user = (await getSession())?.user;
    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { organizationId } = await getOrganizationIdAndSlug();
    if (organizationId !== user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const owner = { organizationId, userId: user.id };
    const body = (await request.json()) as Partial<AvoChatApiRequest> & {
      id?: string;
      operation?: string;
      revision?: number;
      eventId?: string;
      builderRequest?: BuilderAIChatRequest;
      claimId?: string;
      imageKeys?: string[];
      entries?: Array<{ id: string; eventId: string }>;
      editorRequest?: AvoEditorTaskInput["request"] & { kind?: string };
    };

    if (body.operation === "seen_many") {
      if (
        !Array.isArray(body.entries) ||
        body.entries.length > 30 ||
        body.entries.some(
          (entry) =>
            !entry ||
            typeof entry.id !== "string" ||
            !/^[a-zA-Z0-9-]{1,100}$/.test(entry.id) ||
            typeof entry.eventId !== "string" ||
            !/^[a-zA-Z0-9-]{1,100}$/.test(entry.eventId),
        )
      ) {
        return NextResponse.json(
          { error: "Invalid task events" },
          { status: 400 },
        );
      }

      const seen = await markAvoTasksSeen(owner, body.entries);
      return NextResponse.json({ seen });
    }

    if (!body.id || !/^[a-zA-Z0-9-]{1,100}$/.test(body.id)) {
      return NextResponse.json({ error: "Invalid task ID" }, { status: 400 });
    }

    if (
      body.imageKeys !== undefined &&
      (!Array.isArray(body.imageKeys) ||
        body.imageKeys.length > 3 ||
        body.imageKeys.some(
          (key) =>
            typeof key !== "string" ||
            !/^private\/avo-inspections\/[a-f\d-]+\.png$/i.test(key),
        ))
    ) {
      return NextResponse.json(
        { error: "Invalid image references" },
        { status: 400 },
      );
    }

    if (body.operation === "seen") {
      if (!body.eventId || !/^[a-zA-Z0-9-]{1,100}$/.test(body.eventId)) {
        return NextResponse.json(
          { error: "Invalid event ID" },
          { status: 400 },
        );
      }

      const seen = await markAvoTaskSeen(owner, body.id, body.eventId);
      return NextResponse.json({ seen });
    }

    if (
      body.operation === "claim_browser" ||
      body.operation === "ack_browser" ||
      body.operation === "dismiss_browser" ||
      body.operation === "continue_browser"
    ) {
      if (
        !Number.isSafeInteger(body.revision) ||
        (body.operation !== "dismiss_browser" &&
          body.operation !== "continue_browser" &&
          (!body.claimId || !/^[a-zA-Z0-9-]{1,100}$/.test(body.claimId))) ||
        !body.eventId ||
        !/^[a-zA-Z0-9-]{1,100}$/.test(body.eventId)
      ) {
        return NextResponse.json(
          { error: "Invalid browser action" },
          { status: 400 },
        );
      }

      const task = await getAvoTask(owner, body.id);
      if (!task) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }

      const result = [...task.events]
        .reverse()
        .find((event) => event.type === "result")?.data as
        | AvoChatResult
        | undefined;

      if (
        task.status !== "waiting_for_browser" ||
        task.revision !== body.revision ||
        result?.status !== "completed" ||
        !result.proposals?.some(
          (proposal) =>
            proposal.id === body.eventId &&
            (proposal.payload.avoBuilderAction ||
              proposal.payload.avoEditorAction ||
              proposal.payload.avoFormAction),
        ) ||
        task.browserAppliedIds?.includes(body.eventId)
      ) {
        return NextResponse.json({ error: "Task changed" }, { status: 409 });
      }

      const finished = !result.proposals?.some(
        (proposal) =>
          proposal.id !== body.eventId &&
          (proposal.payload.avoBuilderAction ||
            proposal.payload.avoEditorAction ||
            proposal.payload.avoFormAction) &&
          !task.browserAppliedIds?.includes(proposal.id),
      );

      const changed =
        body.operation === "claim_browser"
          ? await claimAvoBrowserAction({
              owner,
              id: task._id,
              revision: task.revision,
              claimId: body.claimId!,
              proposalId: body.eventId,
            })
          : body.operation === "dismiss_browser"
            ? await dismissAvoBrowserAction({
                owner,
                id: task._id,
                revision: task.revision,
                proposalId: body.eventId,
                finished,
                event: {
                  id: crypto.randomUUID(),
                  type: "browser_action_dismissed",
                  data: { proposalId: body.eventId },
                  createdAt: new Date(),
                },
              })
            : await acknowledgeAvoBrowserAction({
                owner,
                id: task._id,
                revision: task.revision,
                claimId:
                  body.operation === "continue_browser"
                    ? (task.browserClaimId ?? "")
                    : body.claimId!,
                proposalId: body.eventId,
                finished,
                event: {
                  id: crypto.randomUUID(),
                  type:
                    body.operation === "continue_browser"
                      ? "browser_action_uncertain"
                      : "browser_action_applied",
                  data: { proposalId: body.eventId },
                  createdAt: new Date(),
                },
              });

      if (!changed) {
        return NextResponse.json({ error: "Task changed" }, { status: 409 });
      }

      return NextResponse.json({ ok: true });
    }

    if (body.operation === "cancel") {
      await requestAvoTaskCancellation(owner, body.id);
      const task = await getAvoTask(owner, body.id);
      if (!task) return NextResponse.json({ ok: true });

      if (task.status === "waiting_for_browser" && task.browserClaimId) {
        return NextResponse.json(
          { error: "Browser action already claimed" },
          { status: 409 },
        );
      }

      if (
        ["running", "waiting_for_answer", "waiting_for_browser"].includes(
          task.status,
        )
      ) {
        const cancelled = await transitionAvoTask({
          owner,
          id: task._id,
          revision: task.revision,
          from: task.status,
          to: "cancelled",
          requireUnclaimed: task.status === "waiting_for_browser",
          event: {
            id: crypto.randomUUID(),
            type: "cancelled",
            data: null,
            createdAt: new Date(),
          },
        });

        if (!cancelled) {
          return NextResponse.json({ error: "Task changed" }, { status: 409 });
        }
      }

      return NextResponse.json({ ok: true });
    }

    if (body.operation === "answer") {
      if (
        !body.message?.trim() ||
        !Number.isSafeInteger(body.revision) ||
        !body.eventId ||
        !/^[a-zA-Z0-9-]{1,100}$/.test(body.eventId)
      ) {
        return NextResponse.json({ error: "Invalid answer" }, { status: 400 });
      }

      const task = await getAvoTask(owner, body.id);
      if (!task) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }

      if (
        task.events.some(
          (event) =>
            event.id === body.eventId &&
            event.type === "answer" &&
            event.data === body.message!.trim(),
        )
      ) {
        if (task.status === "running" && !task.executionId) {
          await schedule({ owner, taskId: task._id, revision: task.revision });
        }

        return NextResponse.json({ id: task._id, revision: task.revision });
      }

      if (
        task.status !== "waiting_for_answer" ||
        task.revision !== body.revision
      ) {
        return NextResponse.json({ error: "Task changed" }, { status: 409 });
      }

      const payload = task.continuation as
        | AvoChatTaskInput
        | AvoBuilderTaskInput
        | AvoEditorTaskInput;

      const previous = [...task.events]
        .reverse()
        .find((event) => event.type === "result")?.data as
        | AvoChatResult
        | undefined;

      if (!payload?.request || previous?.status !== "waiting_for_user") {
        return NextResponse.json(
          { error: "Task cannot be resumed" },
          { status: 409 },
        );
      }

      const answer = body.message.trim();
      const continuation:
        | AvoChatTaskInput
        | AvoBuilderTaskInput
        | AvoEditorTaskInput =
        payload.kind === "app_editor"
          ? continueEditorTurn(
              payload,
              previous.askUser.question,
              answer,
              body.imageKeys,
            )
          : payload.kind === "builder"
            ? {
                ...payload,
                imageKeys: body.imageKeys,
                request: {
                  ...payload.request,
                  message: answer,
                  messages: [
                    ...(payload.request.messages ?? []),
                    { role: "user" as const, content: payload.request.message },
                    {
                      role: "assistant" as const,
                      content: previous.text ?? previous.askUser.question,
                    },
                  ],
                },
              }
            : {
                ...payload,
                imageKeys: body.imageKeys,
                request: {
                  ...payload.request,
                  message: `${answer}\n\n(Replying to: ${previous.askUser.question})`,
                  history: [
                    ...(payload.request.history ?? []),
                    { role: "user", content: payload.request.message },
                    {
                      role: "assistant",
                      content: previous.text ?? previous.askUser.question,
                    },
                  ],
                },
              };

      const changed = await transitionAvoTask({
        owner,
        id: task._id,
        revision: task.revision,
        from: "waiting_for_answer",
        to: "running",
        continuation,
        userMessageId: body.eventId,
        event: {
          id: body.eventId,
          type: "answer",
          data: answer,
          createdAt: new Date(),
        },
      });

      if (!changed) {
        return NextResponse.json({ error: "Task changed" }, { status: 409 });
      }

      await schedule({
        owner,
        taskId: task._id,
        revision: task.revision + 1,
      });

      return NextResponse.json({ id: task._id, revision: task.revision + 1 });
    }

    if (body.operation === "start_editor") {
      const editor = body.editorRequest;
      if (
        !editor ||
        typeof body.userMessageId !== "string" ||
        !/^[a-zA-Z0-9-]{1,100}$/.test(body.userMessageId) ||
        typeof body.conversationId !== "string" ||
        !/^[a-zA-Z0-9-]{1,100}$/.test(body.conversationId) ||
        editor.kind !== "app_editor" ||
        typeof editor.appId !== "string" ||
        !/^[a-zA-Z0-9-]{1,100}$/.test(editor.appId) ||
        typeof editor.surface !== "string" ||
        !/^[a-zA-Z0-9-]{1,100}$/.test(editor.surface) ||
        !editor.request ||
        typeof editor.request !== "object" ||
        Array.isArray(editor.request) ||
        !editor.snapshot ||
        typeof editor.snapshot !== "object" ||
        Array.isArray(editor.snapshot) ||
        typeof editor.request.instruction !== "string" ||
        !editor.request.instruction.trim()
      ) {
        return NextResponse.json(
          { error: "Invalid editor request" },
          { status: 400 },
        );
      }

      const respondToExisting = async (
        existing: NonNullable<Awaited<ReturnType<typeof getAvoTask>>>,
      ) => {
        if (
          existing.conversationId !== body.conversationId ||
          existing.userMessageId !== body.userMessageId
        ) {
          return NextResponse.json(
            { error: "Task ID already in use" },
            { status: 409 },
          );
        }

        if (existing.status === "running" && !existing.executionId) {
          await schedule({
            owner,
            taskId: existing._id,
            revision: existing.revision,
          });
        }

        return NextResponse.json({
          id: existing._id,
          revision: existing.revision,
        });
      };

      const existing = await getAvoTask(owner, body.id);
      if (existing) return respondToExisting(existing);

      const app = await assertCanAccessConnectedApp(editor.appId, user).catch(
        () => null,
      );

      if (!app) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      if (
        !isAvoEditorForApp(editor.surface, app.name) ||
        app.status !== "connected"
      ) {
        return NextResponse.json(
          { error: "Editor app unavailable" },
          { status: 403 },
        );
      }

      const services = await getServicesContainer();
      const request = new Request("http://localhost/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editor.request),
      });

      const permission =
        await services.connectedAppsService.getAdminCallPermission(
          editor.appId,
          ["ai", "generate"],
          request.clone(),
        );

      const critical =
        await services.connectedAppsService.getAdminCallCriticalGrant(
          editor.appId,
          ["ai", "generate"],
          request.clone(),
        );

      if (
        critical ||
        !permission ||
        !canInvokeAppProcess(user, withCatalogTarget(app).target, permission)
      ) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const t = await getI18nAsync("admin");
      const payload: AvoEditorTaskInput = {
        kind: "app_editor",
        user,
        imageKeys: body.imageKeys,
        request: {
          appId: editor.appId,
          surface: editor.surface,
          request: editor.request,
          snapshot: editor.snapshot,
        },
        challengeText: {
          question: t("avo.siteLook.screenshotLinkQuestion"),
          reason: t("avo.siteLook.screenshotLinkReason"),
          label: t("avo.siteLook.screenshotLinkLabel"),
        },
        applyLabel: t("avo.editorChangesReady"),
      };

      const now = new Date();
      try {
        await createAvoTask({
          _id: body.id,
          ...owner,
          conversationId: body.conversationId,
          userMessageId: body.userMessageId,
          status: "running",
          revision: 0,
          events: [],
          continuation: payload,
          createdAt: now,
          updatedAt: now,
        });
      } catch (error) {
        const concurrent = await getAvoTask(owner, body.id);
        if (concurrent) return respondToExisting(concurrent);

        throw error;
      }

      if (await isAvoTaskCancellationRequested(owner, body.id)) {
        await transitionAvoTask({
          owner,
          id: body.id,
          revision: 0,
          from: "running",
          to: "cancelled",
          event: {
            id: crypto.randomUUID(),
            type: "cancelled",
            data: null,
            createdAt: new Date(),
          },
        });

        return NextResponse.json({ id: body.id, revision: 1 });
      }

      await schedule({ owner, taskId: body.id, revision: 0 });
      return NextResponse.json({ id: body.id, revision: 0 }, { status: 202 });
    }

    if (body.operation === "start_builder") {
      const rate = checkRateLimit({
        key: `builder-ai:${organizationId}:${user.id}`,
        limit: Number(process.env.AI_RATE_LIMIT ?? 30),
        windowMs: Number(process.env.AI_RATE_WINDOW_MS ?? 60_000),
      });

      if (!rate.allowed) {
        return NextResponse.json(
          { error: "Rate limit exceeded" },
          { status: 429 },
        );
      }

      const builder = body.builderRequest;
      if (
        !builder ||
        !["page", "footer", "email", "text-message"].includes(
          builder.builder,
        ) ||
        !builder.document ||
        !builder.message?.trim() ||
        !assertDocumentRevision(builder.document, builder.documentRevision).ok
      ) {
        return NextResponse.json(
          { error: "Invalid builder request" },
          { status: 400 },
        );
      }

      const existing = await getAvoTask(owner, body.id);
      if (existing) {
        if (existing.status === "running" && !existing.executionId) {
          await schedule({
            owner,
            taskId: existing._id,
            revision: existing.revision,
          });
        }

        return NextResponse.json({
          id: existing._id,
          revision: existing.revision,
        });
      }

      const t = await getI18nAsync("admin");
      const bt = await getTranslations("builder.ai");
      const payload: AvoBuilderTaskInput = {
        kind: "builder",
        user,
        imageKeys: body.imageKeys,
        request: builder,
        challengeText: {
          question: t("avo.siteLook.screenshotLinkQuestion"),
          reason: t("avo.siteLook.screenshotLinkReason"),
          label: t("avo.siteLook.screenshotLinkLabel"),
        },
        localizedStrings: {
          offTopicRefusal: bt("responses.offTopic"),
          missingProposal: bt("responses.missingProposal"),
        },
      };

      const now = new Date();
      await createAvoTask({
        _id: body.id,
        ...owner,
        conversationId: body.conversationId?.trim() || crypto.randomUUID(),
        userMessageId: body.userMessageId,
        status: "running",
        revision: 0,
        events: [],
        continuation: payload,
        createdAt: now,
        updatedAt: now,
      });

      if (await isAvoTaskCancellationRequested(owner, body.id)) {
        await transitionAvoTask({
          owner,
          id: body.id,
          revision: 0,
          from: "running",
          to: "cancelled",
          event: {
            id: crypto.randomUUID(),
            type: "cancelled",
            data: null,
            createdAt: new Date(),
          },
        });

        return NextResponse.json({ id: body.id, revision: 1 });
      }

      await schedule({ owner, taskId: body.id, revision: 0 });
      return NextResponse.json({ id: body.id, revision: 0 }, { status: 202 });
    }

    if (body.operation !== "start" || !body.message?.trim() || !body.context) {
      return NextResponse.json(
        { error: "message and context are required" },
        { status: 400 },
      );
    }

    const rate = checkRateLimit({
      key: `avo:${organizationId}:${user.id}`,
      limit: Number(process.env.AI_RATE_LIMIT ?? 30),
      windowMs: Number(process.env.AI_RATE_WINDOW_MS ?? 60_000),
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429 },
      );
    }

    const existing = await getAvoTask(owner, body.id);
    if (existing) {
      if (existing.status === "running" && !existing.executionId) {
        await schedule({
          owner,
          taskId: existing._id,
          revision: existing.revision,
        });
      }

      return NextResponse.json({
        id: existing._id,
        revision: existing.revision,
      });
    }

    const services = await getServicesContainer();
    const { timeZone } =
      await services.configurationService.getConfiguration("general");

    const language = body.context.language ?? user.language ?? "en";
    const context = {
      ...body.context,
      timeZone: timeZone || "UTC",
      nowIso: new Date().toISOString(),
      language,
    };

    if (context.entityType === "avo-insight") {
      const { service, access } = await getInsightAccess();
      const insight = await service.get(
        context.entityId ?? "",
        access,
        false,
        true,
      );

      context.summary = {
        insightId: insight._id,
        detectorId: insight.detectorId,
        facts: insightFactValues(insight.facts),
        revision: insight.revision,
      };
    }

    const t = await getI18nAsync("admin");
    const payload: AvoChatTaskInput = {
      user,
      imageKeys: body.imageKeys,
      request: {
        organizationId,
        message: body.message.trim(),
        context,
        history: body.history,
        actionId: body.actionId ?? context.actionId,
        language,
      },
      challengeText: {
        question: t("avo.siteLook.screenshotLinkQuestion"),
        reason: t("avo.siteLook.screenshotLinkReason"),
        label: t("avo.siteLook.screenshotLinkLabel"),
      },
    };

    const now = new Date();
    await createAvoTask({
      _id: body.id,
      ...owner,
      conversationId: body.conversationId?.trim() || crypto.randomUUID(),
      userMessageId: body.userMessageId,
      status: "running",
      revision: 0,
      events: [],
      continuation: payload,
      createdAt: now,
      updatedAt: now,
    });

    if (await isAvoTaskCancellationRequested(owner, body.id)) {
      await transitionAvoTask({
        owner,
        id: body.id,
        revision: 0,
        from: "running",
        to: "cancelled",
        event: {
          id: crypto.randomUUID(),
          type: "cancelled",
          data: null,
          createdAt: new Date(),
        },
      });

      return NextResponse.json({ id: body.id, revision: 1 });
    }

    await schedule({ owner, taskId: body.id, revision: 0 });
    return NextResponse.json({ id: body.id, revision: 0 }, { status: 202 });
  } catch (error) {
    unstable_rethrow(error);
    logger.error({ err: error }, "Failed to update Avo task");
    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}
