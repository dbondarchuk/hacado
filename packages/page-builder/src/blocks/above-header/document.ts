import type { TReaderBlock } from "@hacado/builder/reader";

export const ABOVE_HEADER_PLACEMENT = "above-header";

/** The page element is stored among the page's root children. */
export function findAboveHeaderBlock(
  document: unknown,
): TReaderBlock | undefined {
  if (!document || typeof document !== "object") return undefined;

  const page = document as { data?: { children?: unknown } };
  if (!Array.isArray(page.data?.children)) {
    return undefined;
  }

  return page.data.children.find(
    (child: TReaderBlock) =>
      child?.metadata?.placement === ABOVE_HEADER_PLACEMENT,
  );
}

export function withoutAboveHeaderBlocks(
  children: TReaderBlock[],
): TReaderBlock[] {
  return children.filter(
    (child) => child?.metadata?.placement !== ABOVE_HEADER_PLACEMENT,
  );
}
