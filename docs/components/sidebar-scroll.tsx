"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Keep the active page visible without scrolling the main document. */
export function SidebarScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const sidebar = document.querySelector<HTMLElement>(".nextra-sidebar");
    const menu = sidebar?.querySelector<HTMLElement>(".nextra-scrollbar");
    if (!sidebar || !menu) return;

    let cancelled = false;
    const reveal = () => {
      if (cancelled || !sidebar.getClientRects().length) return;
      const active = menu.querySelector<HTMLElement>("li.active");
      if (!active || !active.getClientRects().length) return;
      const item = active.getBoundingClientRect();
      const viewport = menu.getBoundingClientRect();
      if (item.top >= viewport.top && item.bottom <= viewport.bottom) return;
      menu.scrollTo({
        top:
          menu.scrollTop +
          item.top -
          viewport.top -
          (viewport.height - item.height) / 2,
        behavior: "instant",
      });
    };
    const cancel = () => {
      cancelled = true;
    };
    for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
      sidebar.addEventListener(event, cancel, { passive: true });
    }
    const frame = requestAnimationFrame(reveal);
    // Nextra can restore a previous position or expand a nested section after mount.
    const timer = window.setTimeout(reveal, 550);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
        sidebar.removeEventListener(event, cancel);
      }
    };
  }, [pathname]);

  return null;
}
