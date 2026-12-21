import type { NormalizedAIError, NormalizedAIErrorCode } from "../types";

export class BuilderAIError extends Error {
  readonly code: NormalizedAIErrorCode;
  readonly retryable: boolean;
  readonly provider?: string;
  readonly cause?: unknown;

  constructor(error: NormalizedAIError) {
    super(error.message);
    this.name = "BuilderAIError";
    this.code = error.code;
    this.retryable = error.retryable;
    this.provider = error.provider;
    this.cause = error.cause;
  }

  toJSON(): NormalizedAIError {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      provider: this.provider,
    };
  }
}

export function normalizeProviderError(
  error: unknown,
  provider?: string,
): NormalizedAIError {
  if (error instanceof BuilderAIError) {
    return error.toJSON();
  }

  const message =
    error instanceof Error ? error.message : "Unknown provider error";

  // SDK retry errors wrap the final provider error in `lastError`, while the
  // gateway can wrap a transport failure in `cause`. Inspect both without
  // losing the original error message returned to the caller.
  const seen = new Set<unknown>();
  const pending: unknown[] = [error];
  const messages: string[] = [];
  let serverError = false;
  while (pending.length) {
    const current = pending.pop();
    if (!current || typeof current !== "object" || seen.has(current)) continue;

    seen.add(current);
    const record = current as Record<string, unknown>;
    if (typeof record.message === "string") messages.push(record.message);
    if (typeof record.statusCode === "number" && record.statusCode >= 500) {
      serverError = true;
    }

    pending.push(record.cause, record.lastError);
  }

  const lower = messages.join(" ").toLowerCase();

  if (
    lower.includes("unauthorized") ||
    lower.includes("authentication") ||
    lower.includes("api key")
  ) {
    return {
      code: "authentication",
      message,
      retryable: false,
      provider,
      cause: error,
    };
  }

  if (lower.includes("rate limit") || lower.includes("429")) {
    return {
      code: "rate_limit",
      message,
      retryable: true,
      provider,
      cause: error,
    };
  }

  if (
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("other side closed") ||
    lower.includes("socket") ||
    lower.includes("econnreset") ||
    lower.includes("terminated")
  ) {
    return {
      code: "timeout",
      message,
      retryable: true,
      provider,
      cause: error,
    };
  }

  if (
    lower.includes("model") &&
    (lower.includes("not found") || lower.includes("unavailable"))
  ) {
    return {
      code: "model_unavailable",
      message,
      retryable: true,
      provider,
      cause: error,
    };
  }

  if (serverError) {
    return {
      code: "provider_error",
      message,
      retryable: true,
      provider,
      cause: error,
    };
  }

  if (
    lower.includes("invalid") ||
    lower.includes("bad request") ||
    lower.includes("400")
  ) {
    return {
      code: "invalid_request",
      message,
      retryable: false,
      provider,
      cause: error,
    };
  }

  return {
    code: "provider_error",
    message,
    retryable: true,
    provider,
    cause: error,
  };
}
