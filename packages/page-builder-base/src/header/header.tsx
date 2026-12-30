"use client";
import { usePortalContext } from "@hacado/builder/portal";
import {
  PageHeaderUpdateModel,
  resolvePageHeaderPosition,
} from "@hacado/types/pages";
import { cn } from "@hacado/ui/cn";
import {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { getColorStyle } from "../style/helpers/colors";
import { blockPreviewLinkNavigation } from "./preview-navigation";
import { resolveHeaderStyle } from "./resolve-style";

function toBackgroundCss(
  color: string | null | undefined,
  withBlur: boolean,
): string | undefined {
  if (!color) {
    return withBlur
      ? "hsl(var(--value-background-color) / 0.9)"
      : "hsl(var(--value-background-color))";
  }

  if (color === "transparent") {
    return "transparent";
  }

  const base = getColorStyle(color);
  if (!base || !withBlur || color === "currentColor") {
    return base;
  }

  if (base.startsWith("hsl(") && !base.includes("/")) {
    return base.replace(/\)$/, " / 0.9)");
  }

  return base;
}

export const HeaderInternal = ({
  config,
  className,
  headerId,
  children,
  forceScrolled,
  isMobile = false,
  preview,
  aboveHeaderContent,
  aboveHeaderPosition = "static",
}: {
  config: PageHeaderUpdateModel;
  className?: string;
  headerId?: string;
  children: ReactNode | ReactNode[];
  forceScrolled?: boolean;
  isMobile?: boolean;
  preview?: boolean;
  aboveHeaderContent?: ReactNode;
  aboveHeaderPosition?: "static" | "sticky";
}) => {
  const [isScrolled, setIsScrolled] = useState(forceScrolled ?? false);
  const slotRef = useRef<HTMLDivElement>(null);
  const [aboveOffset, setAboveOffset] = useState<number | null>(null);

  const { document: portalDocument } = usePortalContext();

  useEffect(() => {
    const effectiveWindow = portalDocument.defaultView ?? window;
    if (forceScrolled !== undefined) {
      setIsScrolled(forceScrolled);
      return;
    }

    const scrollHandler = () => {
      setIsScrolled(effectiveWindow.scrollY > 10);
    };

    scrollHandler();
    effectiveWindow.addEventListener("scroll", scrollHandler, {
      passive: true,
    });

    return () => effectiveWindow.removeEventListener("scroll", scrollHandler);
  }, [forceScrolled, portalDocument]);

  useEffect(() => {
    const slot = slotRef.current;
    const effectiveWindow = portalDocument.defaultView;
    if (!slot || !effectiveWindow || !config.allowContentAbove) return;

    const update = () =>
      setAboveOffset(Math.max(0, slot.getBoundingClientRect().bottom));

    const observer = new ResizeObserver(update);
    observer.observe(slot);
    effectiveWindow.addEventListener("scroll", update, { passive: true });
    effectiveWindow.addEventListener("resize", update);
    update();
    return () => {
      observer.disconnect();
      effectiveWindow.removeEventListener("scroll", update);
      effectiveWindow.removeEventListener("resize", update);
    };
  }, [config.allowContentAbove, portalDocument]);

  const style = resolveHeaderStyle(config, isScrolled, isMobile);
  const resolvedPosition = resolvePageHeaderPosition({
    position: style.position,
    sticky: config.sticky,
  });

  const withBlur = Boolean(style.backdropBlur) && resolvedPosition !== "static";
  const backgroundColor = toBackgroundCss(style.backgroundColor, withBlur);

  const cssVars: CSSProperties = {
    backgroundColor,
    ...(config.allowContentAbove && resolvedPosition !== "static" && !preview
      ? {
          ...(resolvedPosition === "fixed" &&
          aboveOffset === null &&
          aboveHeaderContent
            ? { position: "absolute", top: "auto" }
            : { top: aboveOffset ?? 0 }),
          transitionProperty:
            "background-color, color, filter, backdrop-filter",
        }
      : {}),
  };

  if (style.textColor) {
    cssVars.color = getColorStyle(style.textColor);
    // (cssVars as Record<string, string>)["--value-foreground-color"] =
    //   style.textColor.startsWith("var(")
    //     ? style.textColor.slice(4, -1)
    //     : style.textColor;
  }

  const blockPreviewNavigation = (event: MouseEvent | KeyboardEvent) => {
    if (!preview) return;

    blockPreviewLinkNavigation(event);
  };

  return (
    <>
      {config.allowContentAbove && (
        <div
          ref={slotRef}
          data-above-header-slot
          style={{
            position: aboveHeaderPosition === "sticky" ? "sticky" : "relative",
            top: 0,
            zIndex: 30,
          }}
        >
          {aboveHeaderContent}
        </div>
      )}
      <header
        className={cn(
          "font-light text-[hsl(var(--value-foreground-color))] font-[family-name:--font-primary-value] w-full z-20 transition-all duration-300 header-container",
          withBlur && "backdrop-blur",
          !preview && resolvedPosition === "sticky" && "sticky top-0",
          !preview && resolvedPosition === "fixed" && "fixed top-0 inset-x-0",
          preview && "absolute inset-x-0 top-0",
          style.shadow && "drop-shadow-md",
          headerId && `header-${headerId}-container`,
          className,
        )}
        style={cssVars}
        data-header-id={headerId}
        data-scrolled={isScrolled ? "true" : "false"}
        onClickCapture={blockPreviewNavigation}
        onAuxClickCapture={blockPreviewNavigation}
        onKeyDownCapture={blockPreviewNavigation}
      >
        {children}
      </header>
    </>
  );
};
