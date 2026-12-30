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
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { getColorStyle } from "../style/helpers/colors";
import { blockPreviewLinkNavigation } from "./preview-navigation";
import { resolveHeaderStyle, resolveHeaderWidth } from "./resolve-style";

const borderRadiusClasses = {
  none: "rounded-none",
  sm: "rounded-sm",
  default: "rounded",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
  "3xl": "rounded-3xl",
  full: "rounded-full",
} as const;

const desktopBorderRadiusClasses: Record<
  keyof typeof borderRadiusClasses,
  string
> = {
  none: "lg:rounded-none",
  sm: "lg:rounded-sm",
  default: "lg:rounded",
  md: "lg:rounded-md",
  lg: "lg:rounded-lg",
  xl: "lg:rounded-xl",
  "2xl": "lg:rounded-2xl",
  "3xl": "lg:rounded-3xl",
  full: "lg:rounded-full",
};

const borderRadiusValues: Record<keyof typeof borderRadiusClasses, string> = {
  none: "0px",
  sm: "calc(var(--radius) - 4px)",
  default: "0.25rem",
  md: "calc(var(--radius) - 2px)",
  lg: "var(--radius)",
  xl: "0.75rem",
  "2xl": "1rem",
  "3xl": "1.5rem",
  full: "9999px",
};

const initialScrolledShadow =
  "drop-shadow(0 4px 3px rgb(0 0 0 / 0.07)) drop-shadow(0 2px 2px rgb(0 0 0 / 0.06))";

const useClientLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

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
  onScrolledChange,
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
  onScrolledChange?: (scrolled: boolean) => void;
  isMobile?: boolean;
  preview?: boolean;
  aboveHeaderContent?: ReactNode;
  aboveHeaderPosition?: "static" | "sticky";
}) => {
  const initialHeaderId = useId();
  const initialSelector = `script[data-header-initial-id="${initialHeaderId}"][data-header-initial-scrolled="true"] + header`;
  const initialPositionSelector = `script[data-header-initial-id="${initialHeaderId}"][data-header-initial-positioned="true"] + header`;
  const [isScrolled, setIsScrolled] = useState(forceScrolled ?? false);
  const [scrollReady, setScrollReady] = useState(forceScrolled !== undefined);
  const slotRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [aboveOffset, setAboveOffset] = useState<number | null>(null);

  const { document: portalDocument } = usePortalContext();

  useClientLayoutEffect(() => {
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

  const needsInitialFixedAbove = Boolean(
    !preview &&
      resolvedPosition === "fixed" &&
      config.allowContentAbove &&
      aboveHeaderContent,
  );

  const needsInitialScrollState =
    !preview &&
    resolvedPosition !== "static" &&
    Boolean(
      config.scrolled ||
        config.mobile?.scrolled ||
        ((config.useCustomMenuButton ?? Boolean(config.menuButton)) &&
          (config.menuButton?.scrolled ||
            config.menuButton?.mobile?.scrolled)) ||
        needsInitialFixedAbove,
    );

  const initialMobileScrolledStyle = resolveHeaderStyle(config, true, true);
  const initialDesktopScrolledStyle = resolveHeaderStyle(config, true, false);
  const initialMobileRestStyle = resolveHeaderStyle(config, false, true);
  const initialDesktopRestStyle = resolveHeaderStyle(config, false, false);
  const mobileStyle = resolveHeaderStyle(config, isScrolled, true);
  const desktopStyle = resolveHeaderStyle(config, isScrolled, false);
  const restStyle = resolveHeaderStyle(config, false, isMobile);
  const stickyThreshold =
    (restStyle.topOffset ?? 0) +
    (config.allowContentAbove ? (aboveOffset ?? 0) : 0);

  useClientLayoutEffect(() => {
    const effectiveWindow = portalDocument.defaultView ?? window;
    const update = () => {
      const scrolled =
        forceScrolled !== undefined
          ? forceScrolled
          : resolvedPosition === "sticky"
            ? (markerRef.current?.getBoundingClientRect().top ?? Infinity) <
              stickyThreshold
            : effectiveWindow.scrollY > 10;

      setIsScrolled(scrolled);
      onScrolledChange?.(scrolled);
    };

    update();
    let frame = 0;
    const finishInitialScroll = () => {
      frame = effectiveWindow.requestAnimationFrame(() => {
        frame = effectiveWindow.requestAnimationFrame(() => {
          update();
          setScrollReady(true);
        });
      });
    };

    if (!scrollReady) {
      if (!needsInitialScrollState || forceScrolled !== undefined) {
        setScrollReady(true);
      } else if (portalDocument.readyState === "complete") {
        finishInitialScroll();
      } else {
        effectiveWindow.addEventListener("load", finishInitialScroll, {
          once: true,
        });
      }
    }

    effectiveWindow.addEventListener("scroll", update, { passive: true });
    effectiveWindow.addEventListener("resize", update);
    return () => {
      effectiveWindow.cancelAnimationFrame(frame);
      effectiveWindow.removeEventListener("load", finishInitialScroll);
      effectiveWindow.removeEventListener("scroll", update);
      effectiveWindow.removeEventListener("resize", update);
    };
  }, [
    forceScrolled,
    needsInitialScrollState,
    onScrolledChange,
    portalDocument,
    resolvedPosition,
    scrollReady,
    stickyThreshold,
  ]);

  useEffect(() => {
    const effectiveWindow = portalDocument.defaultView ?? window;
    if (!preview) return;

    const container = markerRef.current?.parentElement;
    const update = () =>
      setViewportWidth(container?.clientWidth ?? effectiveWindow.innerWidth);

    const observer = container ? new ResizeObserver(update) : null;
    if (container) observer?.observe(container);
    effectiveWindow.addEventListener("resize", update);
    update();
    return () => {
      observer?.disconnect();
      effectiveWindow.removeEventListener("resize", update);
    };
  }, [portalDocument, preview]);

  const headerWidth = resolveHeaderWidth(
    config,
    viewportWidth,
    isScrolled,
    isMobile,
  );

  const withBlur = Boolean(style.backdropBlur) && resolvedPosition !== "static";
  const backgroundColor = toBackgroundCss(style.backgroundColor, withBlur);

  const cssVars: CSSProperties = {
    backgroundColor,
    ...(needsInitialScrollState && !scrollReady
      ? {
          "--header-initial-width-mobile":
            resolveHeaderWidth(config, 0, true, true) ?? "100%",
          "--header-initial-width-desktop":
            resolveHeaderWidth(config, 1024, true, false) ?? "100%",
          "--header-initial-width-wide":
            resolveHeaderWidth(config, 1280, true, false) ?? "100%",
          "--header-initial-radius-mobile":
            borderRadiusValues[
              initialMobileScrolledStyle.borderRadius ?? "none"
            ],
          "--header-initial-radius-desktop":
            borderRadiusValues[
              initialDesktopScrolledStyle.borderRadius ?? "none"
            ],
          "--header-initial-rest-offset-mobile": `${initialMobileRestStyle.topOffset ?? 0}px`,
          "--header-initial-rest-offset-desktop": `${initialDesktopRestStyle.topOffset ?? 0}px`,
          "--header-initial-offset-mobile": `${initialMobileScrolledStyle.topOffset ?? 0}px`,
          "--header-initial-offset-desktop": `${initialDesktopScrolledStyle.topOffset ?? 0}px`,
          "--header-initial-shadow-mobile": initialMobileScrolledStyle.shadow
            ? initialScrolledShadow
            : "none",
          "--header-initial-shadow-desktop": initialDesktopScrolledStyle.shadow
            ? initialScrolledShadow
            : "none",
        }
      : {}),
    ...(resolvedPosition !== "static" && config.useCustomWidth
      ? {
          ...(preview
            ? { width: headerWidth ?? "100%" }
            : {
                "--header-width-mobile":
                  resolveHeaderWidth(config, 0, isScrolled, true) ?? "100%",
                "--header-width-desktop":
                  resolveHeaderWidth(config, 1024, isScrolled, false) ?? "100%",
                "--header-width-wide":
                  resolveHeaderWidth(config, 1280, isScrolled, false) ?? "100%",
              }),
          maxWidth: "100%",
          marginInline: "auto",
          minWidth: 0,
        }
      : {}),
    ...(resolvedPosition !== "static"
      ? preview
        ? { top: style.topOffset ?? 0 }
        : {
            "--header-offset-mobile": `${(config.allowContentAbove ? (aboveOffset ?? 0) : 0) + (mobileStyle.topOffset ?? 0)}px`,
            "--header-offset-desktop": `${(config.allowContentAbove ? (aboveOffset ?? 0) : 0) + (desktopStyle.topOffset ?? 0)}px`,
          }
      : {}),
    ...(config.allowContentAbove && resolvedPosition !== "static" && !preview
      ? {
          ...(resolvedPosition === "fixed" &&
          aboveOffset === null &&
          aboveHeaderContent
            ? { position: "absolute", top: "auto" }
            : {}),
          transitionProperty: scrollReady
            ? "background-color, color, filter, backdrop-filter"
            : "none",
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
      <div ref={markerRef} aria-hidden="true" style={{ height: 0 }} />
      {needsInitialScrollState && !scrollReady && (
        <>
          <style>{`
            ${needsInitialFixedAbove ? `${initialPositionSelector} { position: fixed !important; top: calc(var(--header-initial-rest-offset-mobile) + var(--header-initial-above, 0px)) !important; }` : ""}
            ${initialSelector} {
              ${config.useCustomWidth ? "width: var(--header-initial-width-mobile) !important; border-radius: var(--header-initial-radius-mobile) !important;" : ""}
              top: calc(var(--header-initial-offset-mobile) + var(--header-initial-above, 0px)) !important;
              filter: var(--header-initial-shadow-mobile) !important;
              ${resolvedPosition === "fixed" ? "position: fixed !important;" : ""}
            }
            @media (min-width: 1024px) {
              ${needsInitialFixedAbove ? `${initialPositionSelector} { top: calc(var(--header-initial-rest-offset-desktop) + var(--header-initial-above, 0px)) !important; }` : ""}
              ${initialSelector} {
                ${config.useCustomWidth ? "width: var(--header-initial-width-desktop) !important; border-radius: var(--header-initial-radius-desktop) !important;" : ""}
                top: calc(var(--header-initial-offset-desktop) + var(--header-initial-above, 0px)) !important;
                filter: var(--header-initial-shadow-desktop) !important;
              }
            }
            ${config.useCustomWidth ? `@media (min-width: 1280px) { ${initialSelector} { width: var(--header-initial-width-wide) !important; } }` : ""}
          `}</style>
          <script
            suppressHydrationWarning
            data-header-initial-id={initialHeaderId}
            dangerouslySetInnerHTML={{
              __html: `(()=>{const script=document.currentScript,sheet=script.previousElementSibling,marker=sheet.previousElementSibling,slot=${config.allowContentAbove ? "marker.previousElementSibling" : "null"},rules=sheet.sheet,rule=rules.cssRules[rules.insertRule(${JSON.stringify(initialSelector + "," + initialPositionSelector + " {}")},rules.cssRules.length)];function update(){if(!script.isConnected){window.removeEventListener('scroll',update);return}const above=slot?Math.max(0,slot.getBoundingClientRect().bottom):0,rest=window.matchMedia('(min-width: 1024px)').matches?${initialDesktopRestStyle.topOffset ?? 0}:${initialMobileRestStyle.topOffset ?? 0};rule.style.setProperty('--header-initial-above',above+'px');script.dataset.headerInitialPositioned='true';script.dataset.headerInitialScrolled=String(${resolvedPosition === "sticky" ? "marker.getBoundingClientRect().top < above + rest" : "window.scrollY > 10"})}update();window.addEventListener('scroll',update,{passive:true})})();`,
            }}
          />
        </>
      )}
      <header
        className={cn(
          "font-light text-[hsl(var(--value-foreground-color))] font-[family-name:--font-primary-value] w-full z-20 transition-all duration-300 header-container",
          withBlur && "backdrop-blur",
          !preview &&
            config.useCustomWidth &&
            resolvedPosition !== "static" &&
            "w-[var(--header-width-mobile)] lg:w-[var(--header-width-desktop)] xl:w-[var(--header-width-wide)]",
          !preview && resolvedPosition === "sticky" && "sticky top-0 mx-auto",
          !preview && resolvedPosition === "fixed" && "fixed top-0 inset-x-0",
          preview && "absolute inset-x-0 top-0",
          !preview &&
            resolvedPosition !== "static" &&
            "top-[var(--header-offset-mobile)] lg:top-[var(--header-offset-desktop)]",
          config.useCustomWidth &&
            resolvedPosition !== "static" &&
            (preview
              ? style.borderRadius && borderRadiusClasses[style.borderRadius]
              : [
                  borderRadiusClasses[mobileStyle.borderRadius ?? "none"],
                  desktopBorderRadiusClasses[
                    desktopStyle.borderRadius ?? "none"
                  ],
                ]),
          !scrollReady && "transition-none",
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
