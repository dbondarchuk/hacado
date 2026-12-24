import { evaluate } from "@hacado/utils/expression";
import { BlockRepeatable } from "../types";

export const REPEATABLE_ITEM_NAME_REGEX = /^[a-zA-Z_$][a-zA-Z_$0-9]*$/;

export const isRepeatable = (
  block: { repeatable?: BlockRepeatable } | null | undefined,
): block is { repeatable: BlockRepeatable } =>
  !!block?.repeatable?.value && !!block.repeatable.itemName;

/** Args for one repeated instance: item under `itemName` and 1-based `{itemName}Index`. */
export function repeatableItemArgs(
  args: Record<string, any> | undefined,
  itemName: string,
  item: unknown,
  index: number,
) {
  return {
    ...args,
    [itemName]: item,
    [`${itemName}Index`]: index + 1,
  };
}

const sliceCount = (value: number | undefined) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : undefined;

/** Evaluated array for a Repeatable block, or `null` when the block is not repeated. */
export function getRepeatableItems(
  block: { repeatable?: BlockRepeatable } | null | undefined,
  args: Record<string, any> | undefined,
): unknown[] | null {
  if (!isRepeatable(block)) return null;

  try {
    const value = evaluate(block.repeatable.value, args ?? {});
    if (!Array.isArray(value)) return [];

    const skip = sliceCount(block.repeatable.skip) ?? 0;
    const take = sliceCount(block.repeatable.take);
    return value.slice(skip, take !== undefined ? skip + take : undefined);
  } catch {
    return [];
  }
}
