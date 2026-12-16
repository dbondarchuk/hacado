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

        async function rows<T>(
          organizationId: string,
          collection: string,
          filter: Record<string, unknown>,
        ) {
          logger.debug(
            { appId: app._id, collection },
            "Querying blog insight source",
          );

          const values = await (
            await props.getDbConnection()
          )
            .collection(collection)
            .find({ ...filter, organizationId })
            .limit(20001)
            .toArray();

          if (values.length > 20000) {
            logger.error(
              { appId: app._id, collection, limit: 20000 },
              "Blog insight dataset exceeds limit",
            );

            throw new Error("Blog insight dataset exceeds limit");
          }

          return values as T[];
        }

        return (async () => {
          const result: CandidateInput[] = [];
          {
            const posts = await rows<{
              organizationId: string;
              appId: string;
              publicationDate: Date;
              title?: string;
              isPublished: boolean;
            }>(ctx.organizationId, "blog-posts", {
              appId: app._id,
              isPublished: true,
              publicationDate: { $lte: ctx.now },
            });

            const latest = Math.max(
              ...posts.map((p) => +new Date(p.publicationDate)),
            );

            if (!posts.length || +ctx.now - latest < 30 * dayMs) {
              logger.debug(
                {
                  appId: app._id,
                  postCount: posts.length,
                  reason: posts.length ? "recent_post" : "no_published_posts",
                },
                "Blog insight skipped",
              );
            }

            if (posts.length && +ctx.now - latest >= 30 * dayMs) {
              result.push({
                occurrenceKey: `${app._id}:${latest}`,
                facts: {
                  name: fact(
                    posts.find(
                      (post) => +new Date(post.publicationDate) === latest,
                    )?.title ?? "",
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
