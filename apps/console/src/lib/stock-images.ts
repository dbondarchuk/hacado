import { StockMediaProvider } from "@hacado/services/stock-media";
import { prospectsGenerationQueue } from "./prospects/queue";

/** Search without creating an organization services container. */
export async function searchConsoleStockImages(args: Record<string, unknown>) {
  const unavailable = {
    available: false,
    providers: [],
    items: [],
    hint: "Stock photos are unavailable. Use supplied images or omit images; do not invent URLs.",
  };

  if (!process.env.UNSPLASH_ACCESS_KEY && !process.env.PEXELS_API_KEY) {
    return unavailable;
  }

  try {
    const redis = await prospectsGenerationQueue().client;
    // This queue is constructed with a standalone Redis connection, not a cluster.
    const provider = new StockMediaProvider(
      redis as ConstructorParameters<typeof StockMediaProvider>[0],
    );

    const filter =
      args.provider === "unsplash" || args.provider === "pexels"
        ? args.provider
        : "all";

    return await provider.searchImages({
      query: typeof args.query === "string" ? args.query : "",
      count:
        typeof args.count === "number" && Number.isFinite(args.count)
          ? args.count
          : undefined,
      provider: filter,
    });
  } catch (error) {
    console.error("Console stock photo search failed", error);
    return unavailable;
  }
}
