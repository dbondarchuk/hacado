import { getLoggerFactory } from "@hacado/logger";
import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import type { InsightCandidate } from "@hacado/types/avo-insights";
import { defineInsightDetector, fact } from "@hacado/utils/insight-facts";
type CandidateInput = Partial<InsightCandidate> &
  Pick<InsightCandidate, "occurrenceKey" | "facts">;

const dayMs = 86400000;
const factDate = (value: Date) => value.toISOString();

export function blogInsightDetectors(
  app: ConnectedAppData,
  props: IConnectedAppProps,
) {
  return [
    defineInsightDetector({
      id: "blog",
      label: "app_blog_admin.insights.stalePost",
      notifications: {
        dashboard: {
          title: { key: "app_blog_admin.insights.stalePost" },
          message: { key: "app_blog_admin.insights.detectedDescription" },
        },
        push: {
          title: { key: "app_blog_admin.insights.stalePost" },
          message: { key: "app_blog_admin.insights.detectedDescription" },
        },
        email: {
          title: { key: "app_blog_admin.insights.stalePost" },
          message: { key: "app_blog_admin.insights.detectedDescription" },
        },
      },
      category: "marketing",
      cadence: "daily",
      events: ["blog.post.*", "app.*"],
      async detect(ctx) {
        const logger = getLoggerFactory(
          "AvoBlogInsights",
          ctx.organizationId,
        )("detect");

        return (async () => {
          const result: CandidateInput[] = [];
          {
            const [post] = await (
              await props.getDbConnection()
            )
              .collection<{
                organizationId: string;
                appId: string;
                publicationDate: Date;
                title?: string;
                isPublished: boolean;
              }>("blog-posts")
              .find(
                {
                  organizationId: ctx.organizationId,
                  appId: app._id,
                  isPublished: true,
                  publicationDate: { $lte: ctx.now },
                },
                { projection: { title: 1, publicationDate: 1 } },
              )
              .sort({ publicationDate: -1, _id: 1 })
              .limit(1)
              .toArray();

            const latest = post ? +new Date(post.publicationDate) : 0;

            if (post && +ctx.now - latest >= 30 * dayMs) {
              result.push({
                occurrenceKey: `${app._id}:${latest}`,
                facts: {
                  name: fact(
                    post.title ?? "",
                    "app_blog_admin.insights.facts.postTitle",
                    "text",
                  ),
                  lastPublished: fact(
                    factDate(new Date(latest)),
                    "app_blog_admin.insights.facts.lastPublished",
                    "date",
                  ),
                  days: fact(
                    Math.floor((+ctx.now - latest) / dayMs),
                    "app_blog_admin.insights.facts.daysSincePublished",
                    "number",
                  ),
                },
                appIds: [app._id],
                permissions: [{ resource: "page", action: "update" }],
                actions: [
                  {
                    id: "prepare",
                    kind: "prepare",
                    assets: [`app:${app._id}:post`],
                  },
                ],
              });
            }
          }

          logger.debug(
            { appId: app._id, candidateCount: result.length },
            "Blog insight evaluated",
          );

          return result;
        })();
      },
    }),
  ];
}
