import { getModel } from "../models/registry";

/**
 * GPT-6 / GPT-6.1 ids reject temperature at default reasoning effort.
 * Prefer registry metadata; fall back to id heuristics for unregistered models.
 */
export function modelSupportsTemperature(modelId: string): boolean {
  const registered = getModel(modelId);

  if (registered && typeof registered.supportsTemperature === "boolean") {
    return registered.supportsTemperature;
  }

  const id = modelId.toLowerCase();

  if (
    id.includes("gpt-6") ||
    id.includes("gpt-5.6") ||
    /(^|\/)o[1-9]/.test(id)
  ) {
    return false;
  }

  return true;
}

/** Omit temperature for models that do not support sampling. */
export function temperatureForModel(
  modelId: string,
  temperature: number | undefined,
): number | undefined {
  if (typeof temperature !== "number") return undefined;
  if (!modelSupportsTemperature(modelId)) return undefined;

  return temperature;
}
