/** A changed opportunity or revoked access needs review, rather than an automatic retry. */
export class InsightPreparationRejectedError extends Error {
  override name = "InsightPreparationRejectedError";
}

/** Infrastructure errors must escape per-material model error handling. */
export function isInsightPreparationInfrastructureError(
  error: unknown,
): boolean {
  if (!error || typeof error !== "object") return false;

  const { name, code } = error as { name?: string; code?: string };
  return (
    [
      "MongoNetworkError",
      "MongoNetworkTimeoutError",
      "MongoServerSelectionError",
    ].includes(name ?? "") ||
    [
      "ECONNRESET",
      "ECONNREFUSED",
      "ETIMEDOUT",
      "EPIPE",
      "ENOTFOUND",
      "EAI_AGAIN",
    ].includes(code ?? "") ||
    ("hasErrorLabel" in error &&
      typeof error.hasErrorLabel === "function" &&
      (error.hasErrorLabel("RetryableWriteError") ||
        error.hasErrorLabel("TransientTransactionError")))
  );
}
