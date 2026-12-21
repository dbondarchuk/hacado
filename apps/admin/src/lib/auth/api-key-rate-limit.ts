export class ApiKeyRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("API token rate limit exceeded");
  }
}

export function getApiKeyRateLimitError(
  value: unknown,
): ApiKeyRateLimitError | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("code" in value) ||
    value.code !== "RATE_LIMITED"
  ) {
    return null;
  }

  const details =
    "details" in value && value.details && typeof value.details === "object"
      ? value.details
      : null;

  const milliseconds =
    details && "tryAgainIn" in details && typeof details.tryAgainIn === "number"
      ? details.tryAgainIn
      : 60_000;

  return new ApiKeyRateLimitError(Math.max(1, Math.ceil(milliseconds / 1000)));
}
