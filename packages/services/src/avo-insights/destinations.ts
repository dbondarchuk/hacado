import type {
  AvoInsight,
  InsightCandidate,
  InsightExecution,
  InsightPreparation,
} from "@hacado/types/avo-insights";
import type { IServicesContainer } from "@hacado/types/services";
import { isDeepStrictEqual } from "node:util";
import { getInsightMaterialProvider } from "./app-materials";

type Reference = Pick<
  NonNullable<InsightExecution["destinations"]>[number],
  "appId" | "asset" | "savedId"
>;

export type InsightDestination = Reference & {
  url: string;
  variable: string;
  templateArguments?: Record<string, unknown>;
};

export function sameDestinationArguments(
  a?: Record<string, unknown>,
  b?: Record<string, unknown>,
): boolean {
  return isDeepStrictEqual(
    JSON.parse(JSON.stringify(a ?? {})),
    JSON.parse(JSON.stringify(b ?? {})),
  );
}

/** Resolve through the app so its own rules protect the recipient and link. */
export async function resolveInsightDestination(
  services: IServicesContainer,
  insight: InsightCandidate,
  reference: Reference,
): Promise<InsightDestination> {
  const { app, provider } = await getInsightMaterialProvider(
    services,
    reference.appId,
    reference.asset,
  );

  const definition = (
    provider.getInsightMaterialAssetsForInsight?.(app, insight) ??
    provider.getInsightMaterialAssets(app)
  ).find((item) => item.asset === reference.asset);

  const variable = definition?.destinationVariable;
  if (
    !variable ||
    !/^[A-Za-z_][A-Za-z0-9_]*$/.test(variable) ||
    ["__proto__", "constructor", "prototype"].includes(variable) ||
    !provider.resolveInsightDestination
  ) {
    throw new Error("The linked material is no longer available");
  }

  const destination = await provider.resolveInsightDestination(
    app,
    reference.asset,
    reference.savedId,
    insight,
  );

  try {
    if (
      !destination ||
      !["http:", "https:"].includes(new URL(destination.url).protocol)
    ) {
      throw new Error();
    }
  } catch {
    throw new Error(
      "The linked material changed or expired; review it before sending",
    );
  }

  const templateArguments = destination!.templateArguments;
  if (
    templateArguments &&
    (Object.hasOwn(templateArguments, variable) ||
      Object.keys(templateArguments).some(
        (key) =>
          !definition?.destinationArgumentRoots?.includes(key) ||
          !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) ||
          ["__proto__", "constructor", "prototype"].includes(key),
      ))
  ) {
    throw new Error("Invalid material template arguments");
  }

  return {
    ...reference,
    variable,
    url: destination!.url,
    ...(templateArguments ? { templateArguments } : {}),
  };
}

/** Find the newest accessible saved app material that declares a destination variable. */
export async function findInsightDestination(
  services: IServicesContainer,
  insight: AvoInsight,
  preparations:
    | Iterable<InsightPreparation>
    | AsyncIterable<InsightPreparation>,
  requestedVariables?: ReadonlySet<string>,
): Promise<InsightDestination | undefined> {
  for await (const preparation of preparations) {
    if (
      !preparation.asset.startsWith("app:") ||
      preparation.status !== "ready" ||
      preparation.revision !== insight.revision ||
      !preparation.result?.id
    ) {
      continue;
    }

    const appId = String(preparation.result.data?.appId ?? "");
    if (!appId) continue;

    const { app, provider } = await getInsightMaterialProvider(
      services,
      appId,
      preparation.asset,
    );

    const variable = (
      provider.getInsightMaterialAssetsForInsight?.(app, insight) ??
      provider.getInsightMaterialAssets(app)
    ).find((item) => item.asset === preparation.asset)?.destinationVariable;

    if (
      !variable ||
      !provider.resolveInsightDestination ||
      (requestedVariables && !requestedVariables.has(variable))
    ) {
      continue;
    }

    return resolveInsightDestination(services, insight, {
      appId,
      asset: preparation.asset,
      savedId: preparation.result.id,
    });
  }

  return undefined;
}

/** Recognize variables in Mustache tags and conditional block expressions. */
export function usesInsightTemplateVariable(
  value: unknown,
  variable: string,
): boolean {
  const escaped = variable.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const word = new RegExp(`(^|[^A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])`);
  const visit = (item: unknown, key?: string): boolean => {
    if (typeof item === "string") {
      return key === "condition"
        ? word.test(item)
        : [...item.matchAll(/\{\{[\s\S]*?\}\}/g)].some((match) =>
            word.test(match[0]),
          );
    }

    if (Array.isArray(item)) return item.some((entry) => visit(entry));

    return (
      !!item &&
      typeof item === "object" &&
      Object.entries(item).some(([name, child]) => visit(child, name))
    );
  };

  return visit(value);
}

/** A conditional block or Mustache section safely hides its contents without a link. */
export function requiresInsightTemplateVariable(
  value: unknown,
  variable: string,
  guardVariable = variable,
): boolean {
  const escaped = guardVariable.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const section = new RegExp(
    `\\{\\{\\s*#\\s*${escaped}\\s*\\}\\}[\\s\\S]*?\\{\\{\\s*\\/\\s*${escaped}\\s*\\}\\}`,
    "g",
  );

  const control = new RegExp(`\\{\\{\\s*[#^/]\\s*${escaped}\\s*\\}\\}`, "g");

  const visit = (item: unknown): boolean => {
    if (typeof item === "string") {
      return usesInsightTemplateVariable(
        item.replace(section, "").replace(control, ""),
        variable,
      );
    }

    if (Array.isArray(item)) return item.some(visit);
    if (!item || typeof item !== "object") return false;

    const obj = item as Record<string, any>;
    if (
      obj.type === "ConditionalContainer" &&
      typeof obj.data?.props?.condition === "string" &&
      obj.data.props.condition.trim() === guardVariable
    ) {
      return visit(obj.data.props.otherwise);
    }

    return Object.values(obj).some(visit);
  };

  return visit(value);
}
