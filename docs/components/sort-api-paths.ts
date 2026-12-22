const methodOrder = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
  "trace",
];

function comparePaths(a: string, b: string): number {
  const aSegments = a.split("/");
  const bSegments = b.split("/");
  for (let i = 0; i < Math.min(aSegments.length, bSegments.length); i++) {
    const left = aSegments[i];
    const right = bSegments[i];
    if (left === right) continue;
    const leftParameter = /^\{[^/]+\}$/.test(left);
    const rightParameter = /^\{[^/]+\}$/.test(right);
    if (leftParameter !== rightParameter) return leftParameter ? -1 : 1;
    return left < right ? -1 : 1;
  }
  return aSegments.length - bSegments.length;
}

/** Sort operations without discarding path-level parameters or other metadata. */
export function sortApiPaths<T extends Record<string, object>>(paths: T): T {
  return Object.fromEntries(
    Object.entries(paths)
      .sort(([a], [b]) => comparePaths(a, b))
      .map(([path, item]) => [
        path,
        Object.fromEntries(
          Object.entries(item).sort(([a], [b]) => {
            const aIndex = methodOrder.indexOf(a);
            const bIndex = methodOrder.indexOf(b);
            if (aIndex === -1 && bIndex === -1) return 0;
            if (aIndex === -1) return -1;
            if (bIndex === -1) return 1;
            return aIndex - bIndex;
          }),
        ),
      ]),
  ) as T;
}
