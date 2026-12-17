const unavailableMessage =
  "We couldn't start sign-in. Check your connection and try again, or contact your administrator.";

export async function signInRedirectUrl(response: Response): Promise<string> {
  const result: unknown = await response.json().catch(() => null);
  if (
    !response.ok ||
    !result ||
    typeof result !== "object" ||
    !("url" in result) ||
    typeof result.url !== "string"
  ) {
    throw new Error(unavailableMessage);
  }

  try {
    const url = new URL(result.url);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.toString();
    }
  } catch {
    // Treat malformed URLs the same as an unavailable sign-in service.
  }

  throw new Error(unavailableMessage);
}

export function signInErrorMessage(error: unknown): string {
  return error instanceof Error && error.message === unavailableMessage
    ? error.message
    : "We couldn't reach the sign-in service. Check your connection and try again.";
}
