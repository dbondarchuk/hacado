import { getSession } from "@/app/utils";
import {
  getActiveConversation,
  getConversation,
  saveActiveConversation,
  type StoredAvoMessage,
} from "@/lib/avo/conversation-store";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function createConversationId() {
  return globalThis.crypto?.randomUUID?.() ?? `avo-conversation-${Date.now()}`;
}

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Get the active Avo conversation
 * responses:
 *   "200":
 *     description: Active conversation or empty messages.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - messages
 *           properties:
 *             conversationId:
 *               type: string
 *             messages:
 *               type: array
 *               items:
 *                 type: object
 *                 required: [id, role, content, createdAt]
 *                 properties:
 *                   id: { type: string }
 *                   role: { type: string, enum: [user, assistant] }
 *                   content: { type: string }
 *                   createdAt: { type: number }
 *                   imageAnalysis: { type: string }
 *                   requestError: { type: string }
 *                   durationMs: { type: number }
 *                   deliveryFailed: { type: boolean }
 *                   deliveryPending: { type: boolean }
 *                   askUserAnswered: { type: boolean }
 *                   replyToQuestion: { type: [string, "null"] }
 *                   appliedProposalIds:
 *                     type: array
 *                     items: { type: string }
 *                   proposalStatuses:
 *                     type: object
 *                     additionalProperties: { type: string, enum: [applied, dismissed, ignored] }
 *   "401":
 *     description: Authentication required.
 *   "500":
 *     description: Request failed.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/conversations")("GET");

  try {
    const session = await getSession();
    const user = session?.user;

    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = request.nextUrl.searchParams.get("id");
    const conversation = id
      ? await getConversation(user.organizationId, user.id, id)
      : await getActiveConversation(user.organizationId, user.id);

    if (!conversation) {
      return NextResponse.json({
        conversationId: undefined,
        messages: [],
      });
    }

    logger.debug(
      {
        organizationId: user.organizationId,
        messageCount: conversation.messages.length,
      },
      "Loaded Avo conversation",
    );

    return NextResponse.json({
      conversationId: conversation.id,
      messages: conversation.messages,
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to load Avo conversation");

    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Save the active Avo conversation
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - messages
 *         properties:
 *           conversationId:
 *             type: string
 *           messages:
 *             type: array
 *             items:
 *               type: object
 *               additionalProperties: true
 * responses:
 *   "200":
 *     description: Saved conversation ID.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - conversationId
 *           properties:
 *             conversationId:
 *               type: string
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "500":
 *     description: Request failed.
 */
export async function PATCH(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/conversations")("PATCH");

  try {
    const session = await getSession();
    const user = session?.user;

    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      conversationId?: string;
      messages?: StoredAvoMessage[];
    };

    if (!Array.isArray(body.messages)) {
      return NextResponse.json(
        { error: "messages is required" },
        { status: 400 },
      );
    }

    const existing = await getActiveConversation(user.organizationId, user.id);
    const conversationId =
      body.conversationId?.trim() || existing?.id || createConversationId();

    await saveActiveConversation(user.organizationId, user.id, {
      id: conversationId,
      messages: body.messages,
      updatedAt: new Date().toISOString(),
    });

    logger.debug(
      {
        organizationId: user.organizationId,
        conversationId,
        messageCount: body.messages.length,
      },
      "Saved Avo conversation",
    );

    return NextResponse.json({ conversationId });
  } catch (error) {
    logger.error({ err: error }, "Failed to save Avo conversation");

    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}
