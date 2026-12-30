import { getLoggerFactory } from "@hacado/logger";
import { ServicesContainer } from "@hacado/services/container";
import { customerPageUrl, getWebsiteUrl } from "@hacado/utils/website";
import type { Redis } from "ioredis";
import { chromium, type Browser, type Page } from "playwright";
import { CLOUDFLARE_CHALLENGE_CODE, isCloudflareChallenge } from "./challenge";
import { runInspectionWithDeadline } from "./inspection-lifecycle";
import type { AvoWorkerJob } from "./jobs";
import { validatePublicUrl } from "./network";
import { readReferenceImage } from "./reference-image";
import { deleteScreenshot, saveScreenshot } from "./storage";

export type InspectPayload = {
  url: string;
  imageOnly: boolean;
  capture: { desktop: boolean; mobile: boolean };
  captureMode: "fullPage" | "viewport" | "section";
  sectionText?: string;
  extract: { styles: boolean; outline: boolean; visibleText: boolean };
};

export function validateInspectPayload(value: unknown): InspectPayload {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid inspection payload");
  }

  const input = value as Record<string, unknown>;
  if (typeof input.url !== "string" || input.url.length > 2048) {
    throw new Error("Invalid inspection URL");
  }

  const capture = (input.capture ?? {}) as Record<string, unknown>;
  const extract = (input.extract ?? {}) as Record<string, unknown>;
  if (typeof capture !== "object" || typeof extract !== "object") {
    throw new Error("Invalid inspection options");
  }

  const captureMode = input.captureMode ?? "fullPage";
  if (!["fullPage", "viewport", "section"].includes(String(captureMode))) {
    throw new Error("Invalid capture mode");
  }

  const sectionText =
    typeof input.sectionText === "string"
      ? input.sectionText.trim().slice(0, 200)
      : undefined;

  if (captureMode === "section" && !sectionText) {
    throw new Error("Section text is required for focused capture");
  }

  return {
    url: input.url,
    imageOnly: input.imageOnly === true,
    captureMode: captureMode as InspectPayload["captureMode"],
    sectionText,
    capture: {
      desktop: capture.desktop !== false,
      mobile: capture.mobile !== false,
    },
    extract: {
      styles: extract.styles !== false,
      outline: extract.outline !== false,
      visibleText: extract.visibleText !== false,
    },
  };
}

type Context = Parameters<
  AvoWorkerJob<InspectPayload, unknown>["execute"]
>[0] & {
  organizationId: string;
  cancelled: () => Promise<boolean>;
  screenshotProgress: (screenshot: {
    storageKey: string;
    viewport: "desktop" | "mobile";
    width: number;
    height: number;
  }) => Promise<void>;
  redis: Redis;
};

async function assertNotCancelled(context: Context) {
  context.signal.throwIfAborted();
  if (context.signal.aborted || (await context.cancelled())) {
    throw new DOMException("Inspection cancelled", "AbortError");
  }
}

type ExtractedPageStyle = {
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  color: string;
  backgroundColor: string;
  borderRadius: string;
  boxShadow: string;
};

type ExtractedPage = {
  title: string;
  styles: {
    body?: ExtractedPageStyle;
    heading?: ExtractedPageStyle;
    button?: ExtractedPageStyle;
  };
  fonts: string[];
  colors: string[];
  outline: { role: string; text: string }[];
  visibleText?: string;
};

async function extractPage(
  page: Page,
  extract: InspectPayload["extract"],
): Promise<ExtractedPage> {
  return page.evaluate(({ styles, outline, visibleText }) => {
    const visible = (element: Element) => {
      const rect = element.getBoundingClientRect();
      const css = getComputedStyle(element);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        css.visibility !== "hidden" &&
        css.display !== "none"
      );
    };

    const style = (element: Element | null) => {
      if (!element) return undefined;

      const css = getComputedStyle(element);
      return {
        fontFamily: css.fontFamily,
        fontSize: css.fontSize,
        fontWeight: css.fontWeight,
        lineHeight: css.lineHeight,
        color: css.color,
        backgroundColor: css.backgroundColor,
        borderRadius: css.borderRadius,
        boxShadow: css.boxShadow,
      };
    };

    const body = styles ? style(document.body) : undefined;
    const heading = styles
      ? style(document.querySelector("h1, h2"))
      : undefined;

    const button = styles
      ? style(
          document.querySelector("button, a[role=button], input[type=submit]"),
        )
      : undefined;

    const elements = outline
      ? Array.from(
          document.querySelectorAll(
            "header, main, section, article, footer, h1, h2, h3",
          ),
        )
          .filter(visible)
          .slice(0, 60)
          .map((element) => ({
            role: element.tagName.toLowerCase(),
            text: (element.textContent || "")
              .trim()
              .replace(/\s+/g, " ")
              .slice(0, 160),
          }))
      : [];

    const fonts = [
      ...new Set(
        [body?.fontFamily, heading?.fontFamily, button?.fontFamily].filter(
          (x): x is string => Boolean(x),
        ),
      ),
    ];

    const colors = [
      ...new Set(
        [
          body?.color,
          body?.backgroundColor,
          heading?.color,
          button?.color,
          button?.backgroundColor,
        ].filter((x): x is string => Boolean(x)),
      ),
    ];

    return {
      title: document.title.slice(0, 200),
      styles: { body, heading, button },
      fonts,
      colors,
      outline: elements,
      visibleText: visibleText
        ? (document.body?.innerText || "").slice(0, 12000)
        : undefined,
    };
  }, extract);
}

async function capturePage(
  page: Page,
  size: { width: number; height: number },
  mode: InspectPayload["captureMode"],
  sectionText?: string,
  requestId?: string,
): Promise<{ png: Buffer; width: number; height: number }> {
  const logger = getLoggerFactory("AvoWorker", undefined, { requestId })(
    "capturePage",
  );

  logger.debug(
    { mode, settleMs: 1000 },
    "Waiting for page content before capture",
  );

  await page.waitForTimeout(1000);
  const pageHeight = await page.evaluate(() =>
    Math.max(
      document.documentElement.scrollHeight,
      document.body?.scrollHeight || 0,
      window.innerHeight,
    ),
  );

  if (mode === "fullPage") {
    if (pageHeight > 15000) {
      throw new Error("Page is too long for a full-page screenshot");
    }

    const scrollSteps = await page.evaluate(async () => {
      const step = Math.max(200, Math.floor(window.innerHeight * 0.75));
      let steps = 0;
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        if (y > 15000) {
          throw new Error("Page is too long for a full-page screenshot");
        }

        // Let intersection-triggered content and animations settle before moving on.
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((resolve) => setTimeout(resolve, 800));
        steps += 1;
      }

      window.scrollTo({ top: 0, behavior: "instant" });
      return steps;
    });

    logger.debug(
      { scrollSteps, scrollPauseMs: 800 },
      "Full-page scroll completed; waiting before capture",
    );

    await page.waitForTimeout(1000);

    const loadedHeight = await page.evaluate(() =>
      Math.max(
        document.documentElement.scrollHeight,
        document.body?.scrollHeight || 0,
        window.innerHeight,
      ),
    );

    if (loadedHeight > 15000) {
      throw new Error("Page is too long for a full-page screenshot");
    }

    const png = await page.screenshot({
      type: "png",
      fullPage: true,
      animations: "disabled",
      timeout: 15000,
    });

    return { png, width: size.width, height: loadedHeight };
  }

  if (mode === "section" && sectionText) {
    const match = page.getByText(sectionText, { exact: false }).first();
    await match.waitFor({ state: "visible", timeout: 5000 });
    const section = match.locator(
      "xpath=ancestor::*[self::section or self::article or self::header or self::footer][1]",
    );

    const target = (await section.count()) > 0 ? section : match;
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    const box = await target.boundingBox();
    if (!box) throw new Error("Requested section is not visible");
    if (box.height > 8000 || box.width > size.width) {
      throw new Error("Requested section is too large to capture");
    }

    const png = await target.screenshot({
      type: "png",
      animations: "disabled",
      timeout: 15000,
    });

    return {
      png,
      width: Math.ceil(box.width),
      height: Math.ceil(box.height),
    };
  }

  const png = await page.screenshot({
    type: "png",
    animations: "disabled",
    timeout: 10000,
  });

  return { png, width: size.width, height: size.height };
}

export async function inspectSite(context: Context, payload: InspectPayload) {
  const logger = getLoggerFactory("AvoWorker", context.organizationId, {
    requestId: context.requestId,
  })("inspectSite");

  // The controlled proxy validates and pins every outbound destination.
  // Playwright routing adds an independent check before requests are sent.
  const proxy = `http://127.0.0.1:${process.env.AVO_PROXY_PORT || 5559}`;

  let browser: Browser | undefined;
  return runInspectionWithDeadline(
    {
      signal: context.signal,
      requestId: context.requestId,
      cancelled: context.cancelled,
      close: async () => {
        await browser?.close();
      },
    },
    async (signal) => {
      context = { ...context, signal };
      const screenshots: Array<{
        storageKey: string;
        viewport: "desktop" | "mobile";
        width: number;
        height: number;
      }> = [];

      const publishedKeys = new Set<string>();
      try {
        const url = await validatePublicUrl(payload.url, context.requestId);
        signal.throwIfAborted();
        logger.debug(
          { hostname: url.hostname },
          "Validated reference destination",
        );

        browser = await chromium.launch({
          timeout: Number(process.env.AVO_NAVIGATION_TIMEOUT_MS || 25000),
          headless: true,
          proxy: {
            server: proxy,
            username: context.requestId,
            password: "avo",
          },
          chromiumSandbox: true,
          args: [
            "--disable-quic",
            "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
          ],
        });

        signal.throwIfAborted();

        let extracted: ExtractedPage | undefined;
        let finalUrl = url.href;
        for (const viewport of ["desktop", "mobile"] as const) {
          if (
            !payload.capture[viewport] &&
            (viewport !== "desktop" || payload.capture.mobile)
          ) {
            continue;
          }

          await assertNotCancelled(context);
          const size =
            viewport === "desktop"
              ? { width: 1440, height: 900 }
              : { width: 390, height: 844 };

          const browserContext = await browser.newContext({
            viewport: size,
            isMobile: viewport === "mobile",
            deviceScaleFactor: 1,
            acceptDownloads: false,
            serviceWorkers: "block",
          });

          try {
            const page = await browserContext.newPage();
            let navigations = 0;
            await page.route("**/*", async (route) => {
              try {
                const request = route.request();
                if (request.isNavigationRequest() && ++navigations > 10) {
                  throw new Error("Too many redirects");
                }

                await validatePublicUrl(request.url(), context.requestId);
                await route.continue();
              } catch {
                await route.abort("blockedbyclient");
              }
            });

            await context.progress("navigating", "avo.siteLook.navigating");
            const navigation = await page.goto(url.href, {
              waitUntil: "domcontentloaded",
              timeout: Number(process.env.AVO_NAVIGATION_TIMEOUT_MS || 25000),
            });

            if (
              payload.imageOnly &&
              !/^image\/(?:png|jpeg|webp|gif)(?:;|$)/i.test(
                navigation?.headers()["content-type"] || "",
              )
            ) {
              throw new Error(
                "Screenshot link must point directly to an image",
              );
            }

            if (
              Number(navigation?.headers()["content-length"] || 0) >
              Number(process.env.AVO_PAGE_MAX_BYTES || 5_000_000)
            ) {
              throw new Error("Reference page exceeds size limit");
            }

            finalUrl = (await validatePublicUrl(page.url())).href;
            logger.debug(
              { viewport, finalUrl },
              "Reference navigation completed",
            );

            await page
              .waitForLoadState("networkidle", { timeout: 4000 })
              .catch(() => undefined);

            if (await isCloudflareChallenge(page, navigation)) {
              logger.warn(
                { hostname: url.hostname },
                "Cloudflare challenge detected",
              );

              throw new Error(CLOUDFLARE_CHALLENGE_CODE);
            }

            await assertNotCancelled(context);
            if (payload.capture[viewport]) {
              await context.progress("capturing", "avo.siteLook.capturing");
              try {
                const { png, width, height } = payload.imageOnly
                  ? await readReferenceImage(navigation, context.requestId)
                  : await capturePage(
                      page,
                      size,
                      payload.captureMode,
                      payload.sectionText,
                      context.requestId,
                    );

                await assertNotCancelled(context);
                const storageKey = await saveScreenshot(
                  context.organizationId,
                  png,
                  context.requestId,
                );

                const screenshot = {
                  storageKey,
                  viewport,
                  width,
                  height,
                };

                logger.debug(
                  { viewport, storageKey, bytes: png.length },
                  "Reference screenshot captured",
                );

                screenshots.push(screenshot);
                await assertNotCancelled(context);
                await context.screenshotProgress(screenshot);
                publishedKeys.add(storageKey);
              } catch (error) {
                logger.warn(
                  { viewport, err: error },
                  "Reference screenshot capture failed",
                );

                if (
                  signal.aborted ||
                  payload.imageOnly ||
                  payload.captureMode === "section" ||
                  (error instanceof Error &&
                    error.message.includes("too long for a full-page"))
                ) {
                  throw error;
                }

                await context.progress(
                  "capturing",
                  "avo.siteLook.captureFailed",
                );
              }
            }

            if (!extracted) {
              await context.progress("extracting", "avo.siteLook.extracting");

              extracted = await extractPage(page, payload.extract);
            }
          } finally {
            await browserContext.close();
          }
        }

        if (
          !extracted ||
          ((payload.capture.desktop || payload.capture.mobile) &&
            !screenshots.length)
        ) {
          throw new Error("No reference screenshot available");
        }

        logger.debug(
          { screenshotCount: screenshots.length, finalUrl },
          "Reference inspection completed",
        );

        await assertNotCancelled(context);
        return { url: payload.url, finalUrl, ...extracted, screenshots };
      } catch (error) {
        const cancelled =
          (signal.reason instanceof Error &&
            signal.reason.name === "AbortError") ||
          (error instanceof Error && error.name === "AbortError");

        await Promise.all(
          screenshots
            .filter(
              ({ storageKey }) => cancelled || !publishedKeys.has(storageKey),
            )
            .map(({ storageKey }) =>
              deleteScreenshot(
                context.organizationId,
                storageKey,
                context.requestId,
              ).catch((cleanupError) =>
                logger.error(
                  { storageKey, error: cleanupError },
                  "Failed to release cancelled screenshot",
                ),
              ),
            ),
        );

        throw error;
      } finally {
        await browser?.close();
      }
    },
  );
}

export type OwnPagePayload = {
  pageId: string;
  capture: InspectPayload["capture"];
};

export function validateOwnPagePayload(value: unknown): OwnPagePayload {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid own-page payload");
  }

  const raw = value as {
    pageId?: unknown;
    capture?: InspectPayload["capture"];
  };

  if (typeof raw.pageId !== "string" || !/^[a-f\d]{24}$/i.test(raw.pageId)) {
    throw new Error("Invalid page id");
  }

  return {
    pageId: raw.pageId,
    capture: {
      desktop: raw.capture?.desktop !== false,
      mobile: raw.capture?.mobile !== false,
    },
  };
}

export async function captureOwnPage(
  context: Context,
  payload: OwnPagePayload,
) {
  const services = ServicesContainer(context.organizationId);
  const [page, organization] = await Promise.all([
    services.pagesService.getPage(payload.pageId),
    services.organizationService.getOrganization(),
  ]);

  if (!page?.published || !organization) {
    throw new Error("Published page not found");
  }

  const url = customerPageUrl(getWebsiteUrl(organization), page.slug, true);
  if (!url) throw new Error("Published page URL unavailable");

  return inspectSite(
    context,
    validateInspectPayload({ url, capture: payload.capture }),
  );
}
