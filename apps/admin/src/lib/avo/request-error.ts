export function classifyAvoFailure(error: unknown): string {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (["ratelimit", "timeout", "blocked", "network"].includes(message)) {
    return message === "ratelimit" ? "rateLimit" : message;
  }

  if (message.includes("rate limit") || message.includes("429")) {
    return "rateLimit";
  }

  if (message.includes("timeout") || message.includes("timed out")) {
    return "timeout";
  }

  if (message.includes("cloudflare") || message.includes("challenge")) {
    return "blocked";
  }

  if (
    message.includes("network") ||
    message.includes("fetch failed") ||
    message.includes("econn")
  ) {
    return "network";
  }

  return "unknown";
}
