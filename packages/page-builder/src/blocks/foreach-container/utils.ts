export function sliceForeachArray<T>(
  array: T[],
  skip?: number,
  take?: number,
): T[] {
  const start = skip ?? 0;
  const end = take !== undefined ? start + take : undefined;
  return array.slice(start, end);
}

/** Args for one loop item: the item under `itemName` and its 1-based `{itemName}Index`. */
export function foreachItemArgs(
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
