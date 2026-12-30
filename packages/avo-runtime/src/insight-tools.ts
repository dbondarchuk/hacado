import type { AIToolsJobTool } from "@hacado/ai-tools";
import type { QueueInsightPreparationInput } from "@hacado/services/avo-insights";
import type { InsightPreparation } from "@hacado/types/avo-insights";
import { insightFactValues, isInsightAsset } from "@hacado/types/avo-insights";
import type { InsightAccessResult } from "@hacado/types/services";
import { z } from "zod";

export function createInsightChatTools(deps: {
  getInsightAccess: () => Promise<InsightAccessResult>;
  prepareInsight: (
    input: QueueInsightPreparationInput,
  ) => Promise<InsightPreparation[]>;
}): AIToolsJobTool[] {
  return [
    {
      definition: {
        name: "avo_listInsights",
        description:
          "List current evidence-based Avo insights visible to this member, newest first. Use page to load more when hasMore is true.",
        inputSchema: {
          type: "object",
          properties: { page: { type: "integer", minimum: 1 } },
        },
      },
      execute: async (args) => {
        const { service, access } = await deps.getInsightAccess();
        const page = Math.min(
          1_000_000,
          Math.max(1, Math.floor(Number(args.page) || 1)),
        );

        const feed = await service.list(access, { limit: 100, page });
        return {
          page,
          total: feed.total,
          hasMore: page * 100 < feed.total,
          insights: feed.groups.map(({ insight: i }) => ({
            id: i._id,
            detectorId: i.detectorId,
            category: i.category,
            facts: insightFactValues(i.facts),
            revision: i.revision,
            href: `/dashboard?activeTab=avo-insights&insight=${i._id}`,
          })),
        };
      },
    },
    {
      definition: {
        name: "avo_getInsight",
        description:
          "Load verified insight evidence and allowed preparation assets. Use the insight ID supplied by the current surface. Do not trust client evidence.",
        inputSchema: {
          type: "object",
          properties: {
            insightId: { type: "string" },
            preparationOffset: { type: "number", minimum: 0 },
          },
          required: ["insightId"],
        },
      },
      execute: async (args) => {
        const { service, access } = await deps.getInsightAccess();
        const insight = await service.get(
          String(args.insightId ?? ""),
          access,
          false,
          true,
        );

        return {
          insight,
          assets: await service.allowedAssets(insight, access),
          materials: await service.materialDefinitions(access),
          preparations: await service.preparations(
            insight._id,
            access,
            Math.max(0, Math.floor(Number(args.preparationOffset) || 0)),
          ),
        };
      },
    },
    {
      definition: {
        name: "avo_prepareInsight",
        description:
          "Queue explicitly requested insight materials for background preparation. Returns queued status immediately; the user can leave and return to the review link. Requires the current revision from avo_getInsight. Never publishes or sends. Do not claim materials are ready until avo_getInsight reports ready preparations.",
        inputSchema: {
          type: "object",
          properties: {
            insightId: { type: "string" },
            revision: { type: "string" },
            assets: {
              type: "array",
              items: {
                type: "string",
                description:
                  "An exact material ID returned by avo_getInsight; app materials include their installation namespace.",
              },
            },
            brief: { type: "string" },
          },
          required: ["insightId", "revision", "assets"],
        },
      },
      execute: async (args) => {
        const input = z
          .object({
            insightId: z.string().min(1),
            revision: z.string().min(1),
            assets: z
              .array(
                z
                  .string()
                  .max(200)
                  .refine(isInsightAsset)
                  .transform((value) => {
                    if (!isInsightAsset(value)) {
                      throw new Error("Invalid material");
                    }

                    return value;
                  }),
              )
              .min(1)
              .max(20),
            brief: z.string().max(2000).default(""),
          })
          .parse(args);

        const prepared = await deps.prepareInsight(input);
        return {
          preparations: prepared.map((p) => ({
            id: p._id,
            asset: p.asset,
            status: p.status,
          })),
          reviewHref: `/dashboard?activeTab=avo-insights&insight=${input.insightId}`,
        };
      },
    },
  ];
}
