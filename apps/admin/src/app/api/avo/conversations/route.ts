import { getSession } from "@/app/utils";
import {
  getActiveConversation,
  saveActiveConversation,
  type StoredAvoMessage,
} from "@/lib/avo/conversation-store";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function createConversationId() {
  return globalThis.crypto?.randomUUID?.() ?? `avo-conversation-${Date.now()}`;
}

export async function GET() {
  const logger = getLoggerFactory("AdminAPI/avo/conversations")("GET");

  try {
    const session = await getSession();
    const user = session?.user;

    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const conversation = await getActiveConversation(
      user.organizationId,
      user.id,
    );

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
