import { readRelatedProposals } from "@hacado/ai-avo";
import { appsApi } from "@hacado/api-sdk/admin/apps";
import type { AskUserRequest } from "@hacado/types/ai";
import { WithTotal } from "@hacado/types/database";
import type { GiftCardAiRunResult } from "./ai/run";
import {
  normalizeGiftCardAiProposal,
  type GiftCardAiProposal,
} from "./ai/schema";
import {
  CreatePurchasedGiftCardAction,
  DesignListModel,
  DesignModel,
  DesignUpdateModel,
  GetDesignsAction,
  GetPurchasedGiftCardsAction,
  GiftCardAiGenerateAction,
  PurchasedGiftCardListModel,
} from "./models";
import { GiftCardStudioSettings } from "./models/settings";

const loggerFactory = (action: string, requestId?: string) => ({
  debug: (data: any, message: string) => {
    console.debug(`[${action}] DEBUG:`, message, {
      ...data,
      ...(requestId ? { requestId } : {}),
    });
  },
  info: (data: any, message: string) => {
    console.log(`[${action}] INFO:`, message, {
      ...data,
      ...(requestId ? { requestId } : {}),
    });
  },
  error: (data: any, message: string) => {
    console.error(`[${action}] ERROR:`, message, {
      ...data,
      ...(requestId ? { requestId } : {}),
    });
  },
});

export async function getDesigns(
  appId: string,
  query: GetDesignsAction["query"],
) {
  const logger = loggerFactory("getDesigns");
  logger.debug({ appId, query }, "Getting designs");

  const result = (await appsApi.callAdminApp(appId, "designs", {
    method: "GET",
    query,
  })) as WithTotal<DesignListModel>;

  logger.debug(
    { appId, query, result: result.items.length, total: result.total },
    "Designs got",
  );

  return result;
}

export async function getDesignById(appId: string, id: string) {
  const logger = loggerFactory("getDesignById");
  logger.debug({ appId, id }, "Getting design by id");

  const result = (await appsApi.callAdminApp(
    appId,
    `designs/${encodeURIComponent(id)}`,
    { method: "GET" },
  )) as DesignModel | null;

  logger.debug({ appId, id, name: result?.name }, "Design got");
  return result;
}

export async function createDesign(appId: string, design: DesignUpdateModel) {
  const logger = loggerFactory("createDesign");
  logger.debug({ appId, design }, "Creating design");

  const result = (await appsApi.callAdminApp(appId, "designs", {
    method: "POST",
    data: design,
  })) as DesignModel;

  logger.debug({ appId, design, resultId: result._id }, "Design created");
  return result;
}

export async function updateDesign(
  appId: string,
  id: string,
  design: DesignUpdateModel,
) {
  const logger = loggerFactory("updateDesign");
  logger.debug({ appId, id, design }, "Updating design");

  const result = (await appsApi.callAdminApp(
    appId,
    `designs/${encodeURIComponent(id)}`,
    { method: "PUT", data: design },
  )) as DesignModel;

  logger.debug({ appId, id, resultId: result._id }, "Design updated");
  return result;
}

export async function deleteDesign(appId: string, id: string) {
  const logger = loggerFactory("deleteDesign");
  logger.debug({ appId, id }, "Deleting design");

  const result = (await appsApi.callAdminApp(
    appId,
    `designs/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  )) as boolean;

  logger.debug({ appId, id, result }, "Design deleted");
  return result;
}

export async function deleteDesigns(appId: string, ids: string[]) {
  const logger = loggerFactory("deleteDesigns");
  logger.debug({ appId, ids }, "Deleting designs");

  const result = (await appsApi.callAdminApp(appId, "designs/bulk-deletions", {
    method: "POST",
    data: {
      ids,
    },
  })) as boolean;

  logger.debug({ appId, ids, result }, "Designs deleted");
  return result;
}

export async function setDesignArchived(
  appId: string,
  id: string,
  isArchived: boolean,
) {
  const logger = loggerFactory("setDesignArchived");
  logger.debug({ appId, id, isArchived }, "Setting design archived");

  const result = (await appsApi.callAdminApp(
    appId,
    `designs/${encodeURIComponent(id)}`,
    { method: "PATCH", data: { isArchived: isArchived } },
  )) as boolean;

  logger.debug({ appId, id, result }, "Design archived");
  return result;
}

export async function setDesignsArchived(
  appId: string,
  ids: string[],
  isArchived: boolean,
) {
  const logger = loggerFactory("setDesignsArchived");
  logger.debug({ appId, ids, isArchived }, "Setting designs archived");

  const result = (await appsApi.callAdminApp(appId, "designs", {
    method: "PATCH",
    data: {
      ids,
      isArchived,
    },
  })) as boolean;

  logger.debug({ appId, ids, result }, "Designs archived");
  return result;
}

export async function checkDesignNameUnique(
  appId: string,
  name: string,
  id?: string,
) {
  const logger = loggerFactory("checkDesignNameUnique");
  logger.debug({ appId, name, id }, "Checking design name uniqueness");

  const result = (await appsApi.callAdminApp(
    appId,
    "designs/name-availability",
    {
      method: "GET",
      query: {
        name,
        id,
      },
    },
  )) as boolean;

  logger.debug({ appId, name, id, result }, "Design name unique");
  return result;
}

export async function getPurchasedGiftCards(
  appId: string,
  query: GetPurchasedGiftCardsAction["query"],
) {
  const logger = loggerFactory("getPurchasedGiftCards");
  logger.debug({ appId, query }, "Getting purchased gift cards");

  const result = (await appsApi.callAdminApp(appId, "purchases", {
    method: "GET",
    query,
  })) as WithTotal<PurchasedGiftCardListModel>;

  logger.debug(
    { appId, query, result: result.items.length, total: result.total },
    "Purchased gift cards got",
  );

  return result;
}

export async function getPurchasedGiftCardById(appId: string, id: string) {
  const logger = loggerFactory("getPurchasedGiftCardById");
  logger.debug({ appId, id }, "Getting purchased gift card by id");

  const result = (await appsApi.callAdminApp(
    appId,
    `purchases/${encodeURIComponent(id)}`,
    { method: "GET" },
  )) as PurchasedGiftCardListModel | null;

  logger.debug(
    { appId, id, code: result?.giftCardCode },
    "Purchased gift card got",
  );

  return result;
}

export async function createPurchasedGiftCard(
  appId: string,
  purchase: CreatePurchasedGiftCardAction["purchase"],
) {
  const logger = loggerFactory("createPurchasedGiftCard");
  logger.debug({ appId, purchase }, "Creating purchased gift card");

  const result = (await appsApi.callAdminApp(appId, "purchases", {
    method: "POST",
    data: purchase,
  })) as PurchasedGiftCardListModel;

  logger.debug(
    { appId, purchase, resultId: result._id },
    "Purchased gift card created",
  );

  return result;
}

export type GetPreviewPayload = {
  designId: string;
  amount: number;
  name?: string;
  email?: string;
  phone?: string;
  toName?: string;
  toEmail?: string;
  message?: string;
};

export async function getPreviewImage(
  appId: string,
  payload: GetPreviewPayload,
): Promise<{ success: true; imageDataUrl: string }> {
  const logger = loggerFactory("getPreviewImage");
  logger.debug({ appId, payload }, "Getting preview image");

  const result = (await appsApi.callAdminApp(appId, "previews", {
    method: "POST",
    data: {
      ...payload,
    },
  })) as { success: true; imageDataUrl: string };

  logger.debug({ appId }, "Preview image got");
  return result;
}

export async function getSettings(appId: string) {
  const logger = loggerFactory("getSettings");
  logger.debug({ appId }, "Getting settings");

  const result = (await appsApi.callAdminApp(appId, "settings", {
    method: "GET",
  })) as GiftCardStudioSettings;

  logger.debug({ appId }, "Settings got");
  return result;
}

export async function updateSettings(
  appId: string,
  settings: Partial<GiftCardStudioSettings>,
) {
  const logger = loggerFactory("updateSettings");
  logger.debug({ appId }, "Updating settings");

  const result = (await appsApi.callAdminApp(appId, "settings", {
    method: "PUT",
    data: {
      ...settings,
    },
  })) as GiftCardStudioSettings;

  logger.debug({ appId }, "Settings updated");
  return result;
}

export async function regenerateGiftCardAssets(
  appId: string,
  id: string,
  assetType: "gift-card" | "invoice",
) {
  const logger = loggerFactory("regenerateGiftCardAssets");
  logger.debug({ appId, id, assetType }, "Regenerating gift card assets");

  const result = (await appsApi.callAdminApp(
    appId,
    `purchases/${encodeURIComponent(id)}/asset-generation-jobs`,
    { method: "POST", data: { assetType: assetType } },
  )) as boolean;

  logger.debug(
    { appId, id, assetType, result },
    "Gift card assets scheduled for regeneration",
  );

  return result;
}

export async function deletePurchasedGiftCard(appId: string, id: string) {
  const logger = loggerFactory("deletePurchasedGiftCard");
  logger.debug({ appId, id }, "Deleting purchased gift card");

  const result = (await appsApi.callAdminApp(
    appId,
    `purchases/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  )) as boolean;

  logger.debug({ appId, id, result }, "Purchased gift card deleted");
  return result;
}

export async function markGiftCardStudioPurchasesRead(appId: string) {
  const logger = loggerFactory("markGiftCardStudioPurchasesRead");
  logger.debug({ appId }, "Marking gift card studio purchases as read");

  try {
    const result = await appsApi.callAdminApp(appId, "purchases/read", {
      method: "PUT",
    });

    logger.info({ appId }, "Gift card studio purchases marked as read");
    return result;
  } catch (error: any) {
    logger.error(
      { appId, error: error?.message || error?.toString() },
      "Error marking gift card studio purchases as read",
    );

    throw error;
  }
}

export async function resendEmail(
  appId: string,
  id: string,
  participantType: "customer" | "recipient",
) {
  const logger = loggerFactory("resendEmail");
  logger.debug(
    { appId, id, participantType },
    `Resending email to ${participantType}`,
  );

  const result = (await appsApi.callAdminApp(
    appId,
    `purchases/${encodeURIComponent(id)}/emails`,
    { method: "POST", data: { participantType: participantType } },
  )) as boolean;

  logger.debug(
    { appId, id, participantType, result },
    `Email ${participantType} resent`,
  );

  return result;
}

export async function generateGiftCardDesignAi(
  appId: string,
  input: Omit<GiftCardAiGenerateAction, never>,
  options?: {
    requestId?: string;
    signal?: AbortSignal;
    onEvent?: (event: string, data: unknown) => void;
  },
): Promise<GiftCardAiRunResult> {
  const requestId = options?.requestId ?? crypto.randomUUID();
  const logger = loggerFactory("generateGiftCardDesignAi", requestId);

  logger.debug(
    { appId, actionId: input.actionId },
    "Generating gift card design AI proposal",
  );

  try {
    const raw = await appsApi.callAdminAppStream(
      appId,
      "ai/generate",
      {
        ...input,
      },
      {
        signal: options?.signal,
        requestId,
        onEvent: options?.onEvent,
      },
    );

    const result = normalizeGiftCardAiRunResult(raw);

    logger.info(
      { appId, actionId: input.actionId, status: result.status },
      "Successfully finished gift card design AI generate",
    );

    return result;
  } catch (error: any) {
    logger.error(
      { appId, error: error?.message || error?.toString() },
      "Error generating gift card design AI proposal",
    );

    throw error;
  }
}

function normalizeGiftCardAiRunResult(value: unknown): GiftCardAiRunResult {
  if (
    value &&
    typeof value === "object" &&
    "status" in value &&
    (value as { status: string }).status === "waiting_for_user" &&
    "askUser" in value
  ) {
    const waiting = value as {
      askUser: AskUserRequest;
      text?: unknown;
    };

    return {
      status: "waiting_for_user",
      askUser: waiting.askUser,
      text: typeof waiting.text === "string" ? waiting.text : undefined,
      relatedProposals: readRelatedProposals(value),
    };
  }

  const relatedProposals = readRelatedProposals(value);
  if (
    value &&
    typeof value === "object" &&
    "status" in value &&
    (value as { status: string }).status === "completed" &&
    relatedProposals &&
    !("proposal" in value)
  ) {
    const summary = (value as { summary?: unknown }).summary;

    return {
      status: "completed",
      summary:
        typeof summary === "string"
          ? summary
          : "I prepared that in the part of Hacado that owns it.",
      relatedProposals,
    };
  }

  if (
    value &&
    typeof value === "object" &&
    "status" in value &&
    (value as { status: string }).status === "completed" &&
    "proposal" in value
  ) {
    return {
      status: "completed",
      proposal: normalizeGiftCardAiProposal(
        (value as { proposal: unknown }).proposal,
      ),
      relatedProposals,
    };
  }

  return {
    status: "completed",
    proposal: normalizeGiftCardAiProposal(value),
  };
}

export type { GiftCardAiProposal, GiftCardAiRunResult };
