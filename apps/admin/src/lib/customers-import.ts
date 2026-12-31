export const CUSTOMER_IMPORT_BATCH_SIZE = 1000;

export const CUSTOMER_IMPORT_SSE = {
  start: "start",
  progress: "progress",
  done: "done",
  error: "error",
} as const;

export type CustomerImportProgressCode =
  | "duplicate"
  | "failed"
  | "invalid_request";

export type CustomerImportStartEvent = {
  total: number;
};

export type CustomerImportProgressEvent = {
  row: number;
  ok: boolean;
  code?: CustomerImportProgressCode;
};

export type CustomerImportDoneEvent = {
  imported: number;
  failed: number;
  total: number;
};

export type CustomerImportErrorEvent = {
  code: string;
};

export function chunkItems<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }

  return chunks;
}
