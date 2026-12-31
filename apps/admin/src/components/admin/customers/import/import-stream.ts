import {
  CUSTOMER_IMPORT_SSE,
  type CustomerImportDoneEvent,
  type CustomerImportProgressEvent,
} from "@/lib/customers-import";
import { parseSseChunk } from "@hacado/utils/sse";

export type ImportBatchRow = {
  row: number;
  customer: Record<string, unknown>;
  sourceId?: string;
};

export async function importCustomerBatch(
  rows: ImportBatchRow[],
  options: {
    signal?: AbortSignal;
    onProgress: (event: CustomerImportProgressEvent) => void;
  },
): Promise<CustomerImportDoneEvent> {
  const response = await fetch("/api/customers/import", {
    method: "POST",
    headers: {
      Accept: "text/event-stream",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ customers: rows }),
    signal: options.signal,
  });

  if (!response.ok || !response.body) {
    throw new Error("import_failed");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let doneEvent: CustomerImportDoneEvent | undefined;
  let streamError: string | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parsed = parseSseChunk(buffer);
    buffer = parsed.rest;

    for (const frame of parsed.events) {
      let payload: unknown;
      try {
        payload = JSON.parse(frame.data);
      } catch {
        payload = undefined;
      }

      if (frame.event === CUSTOMER_IMPORT_SSE.progress) {
        const event = payload as CustomerImportProgressEvent;
        if (typeof event?.row === "number") {
          options.onProgress(event);
        }

        continue;
      }

      if (frame.event === CUSTOMER_IMPORT_SSE.done) {
        doneEvent = payload as CustomerImportDoneEvent;
        continue;
      }

      if (frame.event === CUSTOMER_IMPORT_SSE.error) {
        streamError = "import_failed";
      }
    }
  }

  if (streamError) {
    throw new Error(streamError);
  }

  if (!doneEvent) {
    throw new Error("disconnected");
  }

  return doneEvent;
}
