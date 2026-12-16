import { getLoggerFactory } from "@hacado/logger";
import type {
  AvoInsight,
  InsightCandidate,
  InsightExecution,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import { INSIGHT_DESTINATION_PLACEHOLDER } from "@hacado/types/avo-insights";
import type { IServicesContainer } from "@hacado/types/services";
import { getInsightMaterialProvider } from "./app-materials";

type Destination = NonNullable<InsightExecution["destination"]> & {
  buttonLabels?: Record<string, string>;
};

/** Resolve through the owning app, which is responsible for checking freshness. */
export async function resolveInsightDestination(
  services: IServicesContainer,
  insight: InsightCandidate,
  reference: Omit<Destination, "url">,
): Promise<Destination> {
  const logger = getLoggerFactory("AvoInsightDestination")("resolve");
  logger.debug(
    { appId: reference.appId, asset: reference.asset },
    "Resolving insight destination",
  );

  try {
    const { app, provider } = await getInsightMaterialProvider(
      services,
      reference.appId,
      reference.asset,
    );

    if (!provider.resolveInsightDestination) {
      logger.warn(
        { appId: reference.appId, asset: reference.asset },
        "Insight destination provider unavailable",
      );

      throw new Error("The linked material is no longer available");
    }

    const resolved = await provider.resolveInsightDestination(
      app,
      reference.asset,
      reference.savedId,
      insight,
    );

    let valid = false;
    try {
      valid =
        !!resolved &&
        ["https:", "http:"].includes(new URL(resolved.url).protocol);
    } catch {
      logger.warn(
        { appId: reference.appId },
        "Insight destination URL is invalid",
      );
    }

    if (!resolved || !valid) {
      logger.warn(
        { appId: reference.appId, asset: reference.asset },
        "Insight destination is no longer valid",
      );

      throw new Error(
        "The linked material changed or expired; review it before sending",
      );
    }

    logger.debug(
      { appId: reference.appId, asset: reference.asset },
      "Insight destination resolved",
    );

    return {
      ...reference,
      url: resolved.url,
      ...(resolved.buttonLabels ? { buttonLabels: resolved.buttonLabels } : {}),
    };
  } catch (error) {
    logger.error(
      { err: error, appId: reference.appId, asset: reference.asset },
      "Insight destination resolution failed",
    );

    throw error;
  }
}

/** Use the newest saved app material whose provider offers a destination. */
export async function findInsightDestination(
  services: IServicesContainer,
  insight: AvoInsight,
  preparations: InsightPreparation[],
): Promise<Destination | undefined> {
  const logger = getLoggerFactory("AvoInsightDestination")("find");
  logger.debug(
    { preparationCount: preparations.length },
    "Finding saved insight destination",
  );

  for (const preparation of preparations) {
    if (
      !preparation.asset.startsWith("app:") ||
      preparation.status !== "ready" ||
      preparation.revision !== insight.revision ||
      !preparation.result?.id
    ) {
      logger.debug(
        { preparationId: preparation._id },
        "Skipping unrelated insight material",
      );

      continue;
    }

    const appId = String(preparation.result.data?.appId ?? "");
    if (!appId) {
      logger.warn(
        { preparationId: preparation._id },
        "Saved insight material has no app",
      );

      continue;
    }

    logger.debug(
      { appId, preparationId: preparation._id },
      "Checking saved insight material provider",
    );

    const { provider } = await getInsightMaterialProvider(
      services,
      appId,
      preparation.asset,
    );

    if (!provider.resolveInsightDestination) {
      logger.debug(
        { appId, asset: preparation.asset },
        "Insight material has no destination",
      );

      continue;
    }

    return resolveInsightDestination(services, insight, {
      appId,
      asset: preparation.asset,
      savedId: preparation.result.id,
    });
  }

  logger.debug("No saved insight destination available");
  return undefined;
}

const destinationPrefix = "insight-destination-";

export function destinationBlockId(destination: Destination): string {
  const { appId, asset, savedId } = destination;
  return (
    destinationPrefix +
    Buffer.from(JSON.stringify({ appId, asset, savedId })).toString("base64url")
  );
}

/** Bind the builder's planned button, or insert one before the closing/footer. */
export function placeDestinationButton<
  T extends { type: string; id: string; data: unknown },
>(content: T, destination: Destination | undefined, language: string) {
  const logger = getLoggerFactory("AvoInsightDestination")("placeButton");
  const copy = structuredClone(content);
  const root = copy.data as { children?: unknown[] } | null;
  if (!root || !Array.isArray(root.children)) {
    logger.warn("Insight email has no editable content for the destination");
    throw new Error(
      "This email draft cannot include the linked material; prepare it again",
    );
  }

  let bound = false;
  const visit = (node: unknown): void => {
    if (!node || typeof node !== "object") return;

    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) {
        const item = node[i] as {
          type?: unknown;
          data?: { props?: { url?: unknown } };
        } | null;

        if (
          item?.type === "Button" &&
          item.data?.props?.url === INSIGHT_DESTINATION_PLACEHOLDER
        ) {
          if (!destination || bound) {
            node.splice(i, 1);
            continue;
          }

          (item as { id?: string }).id = destinationBlockId(destination);
          item.data.props.url = destination.url;
          bound = true;
        } else {
          visit(item);
        }
      }

      return;
    }

    for (const value of Object.values(node)) visit(value);
  };

  visit(root.children);

  if (destination && !bound) {
    const label =
      destination.buttonLabels?.[language] ??
      destination.buttonLabels?.en ??
      "View details";

    const button = {
      type: "Button",
      id: destinationBlockId(destination),
      data: {
        props: {
          text: label,
          url: destination.url,
          width: "full",
          size: "large",
          buttonStyle: "rounded",
          buttonTextColor: "{{colors.primaryForeground}}",
          buttonBackgroundColor: "{{colors.primary}}",
        },
        style: {
          padding: { top: 16, bottom: 16, left: 24, right: 24 },
          fontWeight: "normal",
          fontSize: 16,
          textAlign: "center",
        },
      },
    };

    const footer = root.children.findIndex(
      (block, index) =>
        index > 0 &&
        /sent via|©|best regards|kind regards|sincerely|cordialement|saludos|з повагою/i.test(
          JSON.stringify(block),
        ),
    );

    root.children.splice(footer < 0 ? root.children.length : footer, 0, button);
  }

  logger.debug(
    { hasDestination: !!destination, usedPlannedButton: bound },
    "Prepared insight email destination button",
  );

  return copy;
}

/** The block ID preserves the source across editing so a stale link cannot bypass validation. */
export function destinationReference(
  content: unknown,
): Omit<Destination, "url"> | undefined {
  if (!content || typeof content !== "object") return undefined;

  const object = content as Record<string, unknown>;
  if (
    typeof object.id === "string" &&
    object.id.startsWith(destinationPrefix)
  ) {
    try {
      const reference = JSON.parse(
        Buffer.from(
          object.id.slice(destinationPrefix.length),
          "base64url",
        ).toString(),
      );

      if (
        typeof reference.appId === "string" &&
        typeof reference.asset === "string" &&
        reference.asset.startsWith(`app:${reference.appId}:`) &&
        typeof reference.savedId === "string"
      ) {
        return reference;
      }
    } catch {
      getLoggerFactory("AvoInsightDestination")("reference").warn(
        "Invalid insight destination reference",
      );
    }

    getLoggerFactory("AvoInsightDestination")("reference").warn(
      "Insight destination reference rejected",
    );

    throw new Error(
      "The linked material reference is invalid; reopen the email draft",
    );
  }

  for (const value of Object.values(object)) {
    const found = destinationReference(value);
    if (found) return found;
  }

  return undefined;
}
