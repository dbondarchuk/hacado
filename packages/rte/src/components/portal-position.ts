/**
 * Map an iframe-viewport client rect into coordinates relative to portalHost
 * (parent-page overlay). Mirrors builder overlay geometry mapping.
 */
export function positionInPortalHost(
  rect: DOMRect,
  portalHost: HTMLElement,
  sourceView: Window,
  offsetTop = 0,
): { top: number; left: number } {
  const hostRect = portalHost.getBoundingClientRect();
  const ownerDoc = portalHost.ownerDocument;
  let frameTop = hostRect.top;
  let frameLeft = hostRect.left;

  for (const frame of ownerDoc.querySelectorAll("iframe")) {
    try {
      if (frame.contentWindow !== sourceView) continue;

      const iframeRect = frame.getBoundingClientRect();
      frameTop = iframeRect.top;
      frameLeft = iframeRect.left;
      break;
    } catch {
      // cross-origin
    }
  }

  return {
    top: rect.top + frameTop - hostRect.top + offsetTop,
    left: rect.left + frameLeft - hostRect.left + rect.width / 2,
  };
}
