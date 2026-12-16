import type { Page, Response } from "playwright";

export const CLOUDFLARE_CHALLENGE_CODE = "AVO_CLOUDFLARE_CHALLENGE";

export async function isCloudflareChallenge(
  page: Page,
  response: Response | null,
): Promise<boolean> {
  const headers = response?.headers();
  if (headers?.["cf-mitigated"]?.toLowerCase() === "challenge") return true;

  if (
    (response?.status() ?? 0) >= 403 &&
    (headers?.["cf-ray"] ||
      headers?.server?.toLowerCase().includes("cloudflare"))
  ) {
    return true;
  }

  return page.evaluate(() => {
    const title = document.title.toLowerCase();
    const body = document.body?.innerText.toLowerCase() ?? "";
    const challengeForm = document.querySelector(
      'form#challenge-form, [id="cf-challenge-running"], [id="cf-challenge-stage"]',
    );

    const blockedPage =
      body.includes("sorry, you have been blocked") &&
      (body.includes("cloudflare ray id") ||
        Boolean(document.querySelector("#cf-error-details")));

    return (
      Boolean(challengeForm) ||
      blockedPage ||
      (title.includes("just a moment") &&
        Boolean(
          document.querySelector('script[src*="/cdn-cgi/challenge-platform/"]'),
        ))
    );
  });
}
