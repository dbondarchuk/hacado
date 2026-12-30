import { randomUUID } from "node:crypto";

import {
  paginationHint,
  paginationMeta,
  parseLimit,
  parseOffset,
  parseSort,
} from "@hacado/ai-tools";
import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";

import { withAppAiToolsAuthByName } from "../../../lib/app-ai-tool-auth";
import { GIFT_CARD_STUDIO_APP_NAME } from "../const";
import {
  CreateDesignActionType,
  CreatePurchasedGiftCardActionType,
  UpdateDesignActionType,
} from "../models";
import type { GiftCardStudioRepositoryService } from "../service/repository-service";

function genericProposal(
  action: string,
  title: string,
  summary: string | undefined,
  data: Record<string, unknown>,
) {
  return {
    proposal: {
      id: randomUUID(),
      kind: "generic" as const,
      title,
      summary,
      payload: {
        app: GIFT_CARD_STUDIO_APP_NAME,
        action,
        ...data,
      },
    },
  };
}

const giftCardStudioAiToolDefinitions: AppAIToolDefinition[] = [
  {
    name: "list_gift_card_designs",
    description: [
      "List gift card designs (read-only). Optional search, limit/offset,",
      "and sortBy name|createdAt with sortDesc. Returns total/hasMore/nextOffset.",
    ].join(" "),
    ui: {
      label: "Loading designs…",
      labelKey: "app_gift-card-studio_admin.ai.tools.loadingDesigns",
    },
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string" },
        limit: { type: "number" },
        offset: { type: "number" },
        sortBy: { type: "string" },
        sortDesc: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_gift_card_design",
    description: "Load a single gift card design by id (read-only).",
    ui: {
      label: "Loading design…",
      labelKey: "app_gift-card-studio_admin.ai.tools.loadingDesign",
    },
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_create_gift_card_design",
    description:
      "Propose creating a gift card design (does not save). Use this when the user wants a gift card design. Requires design object.",
    priority: 8,
    routingHint: "Use when the user wants a gift card design.",
    ui: {
      label: "Preparing new design…",
      labelKey: "app_gift-card-studio_admin.ai.tools.proposingCreateDesign",
    },
    inputSchema: {
      type: "object",
      properties: {
        design: { type: "object" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["design"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_update_gift_card_design",
    description:
      "Propose updating a gift card design (does not save). Requires id and design patch.",
    ui: {
      label: "Preparing design update…",
      labelKey: "app_gift-card-studio_admin.ai.tools.proposingUpdateDesign",
    },
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        design: { type: "object" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["id", "design"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_record_gift_card_sale",
    description: [
      "Propose recording an admin/in-person gift card sale with a Gift Card Studio design (does not save).",
      "Only use when the user chose a studio design sale. For plain gift cards with no design, use catalog giftCard create/issue instead.",
      "Collect designId via platform_askUser input kind giftCardDesign (picker) - never ask the user to type a design id.",
      "designId is optional only when the user already attached/selected a design in context; otherwise require the picker.",
      "The server generates the gift card code - never ask for a code or payment id.",
      "Ask how payment was made via paymentType: cash, in-person-card, or payment-link.",
      "Requires amountPurchased, customerId, paymentType; designId when selling with a design.",
      "For payment-link also paymentLinkAppId; channel/to when email or sms.",
    ].join(" "),
    priority: 10,
    topics: ["giftCard.sale"],
    routingHint: [
      "When the user wants to sell or issue a gift card, ask via platform_askUser whether to use a studio design or a plain catalog card.",
      "Design path: this tool + giftCardDesign picker.",
      "Plain path: catalog giftCard create/issue (no designId).",
    ].join(" "),
    ui: {
      label: "Preparing gift card sale…",
      labelKey: "app_gift-card-studio_admin.ai.tools.proposingRecordSale",
    },
    inputSchema: {
      type: "object",
      properties: {
        designId: { type: "string" },
        amountPurchased: { type: "number" },
        customerId: { type: "string" },
        paymentType: {
          type: "string",
          enum: ["cash", "in-person-card", "payment-link"],
        },
        paymentLinkAppId: { type: "string" },
        channel: { type: "string", enum: ["email", "sms", "copy"] },
        to: { type: "string" },
        message: { type: "string" },
        toName: { type: "string" },
        toEmail: { type: "string" },
        sendToAnotherRecipient: { type: "boolean" },
        sendCustomerEmail: { type: "boolean" },
        sendRecipientEmail: { type: "boolean" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["amountPurchased", "customerId", "paymentType"],
      additionalProperties: false,
    },
  },
];

export const GIFT_CARD_STUDIO_AI_TOOL_DEFINITIONS = withAppAiToolsAuthByName(
  giftCardStudioAiToolDefinitions,
  {
    list_gift_card_designs: { resource: "giftCard", action: "read" },
    get_gift_card_design: { resource: "giftCard", action: "read" },
    propose_create_gift_card_design: { resource: "giftCard", action: "update" },
    propose_update_gift_card_design: { resource: "giftCard", action: "update" },
    propose_record_gift_card_sale: { resource: "giftCard", action: "create" },
  },
);

export async function executeGiftCardStudioAiTool(
  name: string,
  args: Record<string, unknown>,
  input: {
    appData: ConnectedAppData;
    repositoryService: GiftCardStudioRepositoryService;
  },
): Promise<unknown> {
  if (name === "list_gift_card_designs") {
    const limit = parseLimit(args, { maxLimit: 50 });
    const offset = parseOffset(args);
    const search = typeof args.search === "string" ? args.search.trim() : "";
    const sort = parseSort(args, ["name", "createdAt"], {
      id: "createdAt",
      desc: true,
    });

    const result = await input.repositoryService.getDesigns({
      limit,
      offset,
      search: search || undefined,
      sort,
    });

    const paging = paginationMeta({
      total: result.total,
      limit,
      offset,
      itemCount: result.items.length,
    });

    return {
      available: true,
      items: result.items,
      ...paging,
      hint: paginationHint(paging.hasMore),
    };
  }

  if (name === "get_gift_card_design") {
    const id = typeof args.id === "string" ? args.id.trim() : "";
    if (!id) return { error: "id is required" };

    const design = await input.repositoryService.getDesignById(id);
    if (!design) return { available: false, error: "Design not found" };

    return { available: true, design };
  }

  if (name === "propose_create_gift_card_design") {
    const design = args.design;
    if (!design || typeof design !== "object" || Array.isArray(design)) {
      return { error: "design object is required" };
    }

    return genericProposal(
      CreateDesignActionType,
      typeof args.title === "string" ? args.title : "Create gift card design",
      typeof args.summary === "string" ? args.summary : undefined,
      { design },
    );
  }

  if (name === "propose_update_gift_card_design") {
    const id = typeof args.id === "string" ? args.id.trim() : "";
    const design = args.design;

    if (!id || !design || typeof design !== "object" || Array.isArray(design)) {
      return { error: "id and design object are required" };
    }

    return genericProposal(
      UpdateDesignActionType,
      typeof args.title === "string" ? args.title : "Update gift card design",
      typeof args.summary === "string" ? args.summary : undefined,
      { id, design },
    );
  }

  if (name === "propose_record_gift_card_sale") {
    const designId =
      typeof args.designId === "string" ? args.designId.trim() : "";

    const customerId =
      typeof args.customerId === "string" ? args.customerId.trim() : "";

    const paymentType =
      typeof args.paymentType === "string" ? args.paymentType.trim() : "";

    const amountPurchased = Number(args.amountPurchased);

    if (
      !customerId ||
      !Number.isFinite(amountPurchased) ||
      amountPurchased <= 0
    ) {
      return {
        error: "customerId and positive amountPurchased are required",
      };
    }

    if (!designId) {
      return {
        error:
          "designId is required for Gift Card Studio sales. Collect it with platform_askUser input kind giftCardDesign, or use catalog giftCard create/issue for a plain sale without a design.",
      };
    }

    if (
      paymentType !== "cash" &&
      paymentType !== "in-person-card" &&
      paymentType !== "payment-link"
    ) {
      return {
        error: "paymentType must be cash, in-person-card, or payment-link",
      };
    }

    const purchase: Record<string, unknown> = {
      designId,
      amountPurchased,
      customerId,
      paymentType,
      purchaseChannel: "admin",
    };

    const optionalString = (key: string) => {
      const value = args[key];
      if (typeof value === "string" && value.trim()) {
        purchase[key] = value.trim();
      }
    };

    optionalString("paymentLinkAppId");
    optionalString("channel");
    optionalString("to");
    optionalString("message");
    optionalString("toName");
    optionalString("toEmail");

    if (typeof args.sendToAnotherRecipient === "boolean") {
      purchase.sendToAnotherRecipient = args.sendToAnotherRecipient;
    }

    if (typeof args.sendCustomerEmail === "boolean") {
      purchase.sendCustomerEmail = args.sendCustomerEmail;
    }

    if (typeof args.sendRecipientEmail === "boolean") {
      purchase.sendRecipientEmail = args.sendRecipientEmail;
    }

    return genericProposal(
      CreatePurchasedGiftCardActionType,
      typeof args.title === "string" ? args.title : "Record gift card sale",
      typeof args.summary === "string" ? args.summary : undefined,
      { purchase },
    );
  }

  return { error: `Unknown gift card studio AI tool: ${name}` };
}
