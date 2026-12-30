"use client";

import type { HeaderStyle } from "./resolve-style";

import { usePortalContext } from "@hacado/builder/portal";
import { useI18n } from "@hacado/i18n/client";
import { richTextToString, StaticText } from "@hacado/rte/reader";
import {
  ButtonMenuItem,
  LinkMenuItem,
  MenuItem,
  MenuItemWithSubMenu,
} from "@hacado/types/configuration/styling";
import {
  PageHeaderUpdateModel,
  resolvePageHeaderPosition,
} from "@hacado/types/pages";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@hacado/ui/accordion";
import { cn } from "@hacado/ui/cn";
import { Drawer } from "@hacado/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@hacado/ui/dropdown-menu";
import { Icon } from "@hacado/ui/icon";
import { Link } from "@hacado/ui/link";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import { ChevronDown } from "lucide-react";
import React, {
  CSSProperties,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePageThemeVariables } from "../context/page-theme";
import { ReplaceOriginalColors } from "../helpers/replace-original-colors";
import { getColorStyle } from "../style/helpers/colors";
import {
  HeaderDrawerHeader,
  HeaderDrawerTrigger,
  HeaderMenuButton,
  PortalDrawerContent,
} from "./drawer-content";
import { HeaderInternal } from "./header";
import { Logo } from "./logo";
import {
  initialHeaderOverflowScript,
  measureHeaderMenu,
  measureHeaderMoreMenu,
  shouldCollapseHeaderMenu,
} from "./menu-overflow";
import { blockPreviewLinkNavigation } from "./preview-navigation";
import {
  mergeMenuItemAppearance,
  resolveHeaderMenuButtonStyle,
  resolveHeaderStyle,
} from "./resolve-style";

export { resolveHeaderStyle, resolveHeaderWidth } from "./resolve-style";

export type HeaderProps = {
  name: string;
  logo?: string;
  homeHref?: string;
  config: PageHeaderUpdateModel;
  className?: string;
  headerId?: string;
  forceScrolled?: boolean;
  /** When set, overrides viewport detection for layout + mobile appearance. */
  forceMobile?: boolean;
  preview?: boolean;
  aboveHeaderContent?: React.ReactNode;
  aboveHeaderPosition?: "static" | "sticky";
};

const LinkRender: React.FC<{
  item: Omit<LinkMenuItem, "url" | "type"> | ButtonMenuItem;
}> = ({ item }) => (
  <>
    {item.prefixIcon && (
      <Icon
        name={item.prefixIcon as any}
        className="w-6 h-6"
        aria-label={richTextToString(item.label)}
      />
    )}
    <StaticText value={item.label ?? ""} inline />
    {item.suffixIcon && (
      <Icon
        name={item.suffixIcon as any}
        className="w-6 h-6"
        aria-label={richTextToString(item.label)}
      />
    )}
  </>
);

function itemClassName(
  item: { className?: string | null; doNotCombineClassName?: boolean },
  defaultClassName?: string,
  ...extra: (string | undefined)[]
) {
  return cn(
    !item.doNotCombineClassName && defaultClassName,
    item.className,
    ...extra,
  );
}

function itemColorStyle(item: {
  textColor?: string | null;
}): CSSProperties | undefined {
  if (!item.textColor) return undefined;

  return { color: getColorStyle(item.textColor) };
}

function isMobilePinnedMenuItem(
  item: MenuItemWithSubMenu,
): item is MenuItem & { showOnMobileHeader?: boolean } {
  return (
    item.type !== "submenu" &&
    item.type !== "spacer" &&
    "showOnMobileHeader" in item &&
    Boolean(item.showOnMobileHeader)
  );
}

/** Matches Tailwind `lg` breakpoint used by header desktop/mobile layout. */
const HEADER_MOBILE_MEDIA_QUERY = "(max-width: 1023px)";

function subscribeHeaderMobile(onChange: () => void) {
  const media = window.matchMedia(HEADER_MOBILE_MEDIA_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getHeaderMobileSnapshot() {
  return window.matchMedia(HEADER_MOBILE_MEDIA_QUERY).matches;
}

function getHeaderMobileServerSnapshot() {
  return false;
}

const useClientLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export const Header: React.FC<HeaderProps> = ({
  name,
  logo,
  homeHref,
  config,
  className,
  headerId,
  forceScrolled,
  forceMobile,
  preview,
  aboveHeaderContent,
  aboveHeaderPosition,
}) => {
  const pageThemeVariables = usePageThemeVariables();
  const { body: portalBody } = usePortalContext();
  const t = useI18n("translation");
  const menuBehavior = config.collapseMenuOnOverflow
    ? (config.collapsedMenuBehavior ?? "drawer")
    : "drawer";

  const overflowId = useId();
  const initialOverflowScriptRef = useRef<HTMLScriptElement>(null);
  const [isScrolled, setIsScrolled] = useState(forceScrolled ?? false);
  const [menuCollapsed, setMenuCollapsed] = useState(false);
  const [hiddenMenuItems, setHiddenMenuItems] = useState<number[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelPlacement, setPanelPlacement] = useState({
    width: 0,
    sideOffset: 0,
    alignOffset: 0,
  });

  const panelTriggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const desktopMenuRef = useRef<HTMLElement>(null);
  const measureMenuRef = useRef<HTMLElement>(null);
  const measureActionRef = useRef<HTMLDivElement>(null);
  const mediaMobile = useSyncExternalStore(
    subscribeHeaderMobile,
    getHeaderMobileSnapshot,
    getHeaderMobileServerSnapshot,
  );

  const isMobile = forceMobile ?? mediaMobile;

  const measurePanel = () => {
    const header = contentRef.current?.closest("header");
    const trigger = panelTriggerRef.current;
    if (!header || !trigger) return;

    const headerRect = header.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const next = {
      width: headerRect.width,
      sideOffset: Math.max(0, headerRect.bottom - triggerRect.bottom),
      alignOffset: triggerRect.right - headerRect.right,
    };

    setPanelPlacement((current) =>
      current.width === next.width &&
      current.sideOffset === next.sideOffset &&
      current.alignOffset === next.alignOffset
        ? current
        : next,
    );
  };

  useClientLayoutEffect(() => {
    const content = contentRef.current;
    const menu =
      menuBehavior === "more" ? measureMenuRef.current : desktopMenuRef.current;

    const visibleMenu = desktopMenuRef.current;
    const action = measureActionRef.current;
    const effectiveWindow = content?.ownerDocument.defaultView;
    const initialScript = initialOverflowScriptRef.current as
      | (HTMLScriptElement & { cleanupHeaderOverflow?: () => void })
      | null;

    initialScript?.cleanupHeaderOverflow?.();
    content?.removeAttribute("data-header-overflow");
    Array.from(visibleMenu?.children ?? []).forEach((item) =>
      item.removeAttribute("data-header-initial-hidden"),
    );

    if (
      !content ||
      !menu ||
      !effectiveWindow ||
      !config.collapseMenuOnOverflow ||
      forceMobile === true ||
      (forceMobile === undefined && mediaMobile)
    ) {
      setMenuCollapsed(false);
      return;
    }

    const logo = content.querySelector<HTMLElement>(".header-logo-container");
    if (!logo) return;

    const measure = () => {
      if (menuBehavior === "expand") measurePanel();
      if (menuBehavior === "more" && action) {
        const result = measureHeaderMoreMenu(
          content,
          menu,
          action,
          measureHeaderMenu,
          shouldCollapseHeaderMenu,
        );

        setMenuCollapsed(result.collapsed);
        setHiddenMenuItems((previous) =>
          previous.length === result.hidden.length &&
          previous.every((item, index) => item === result.hidden[index])
            ? previous
            : result.hidden,
        );
      } else {
        setMenuCollapsed(
          measureHeaderMenu(content, menu, shouldCollapseHeaderMenu),
        );
      }
    };

    const observer = new ResizeObserver(measure);
    observer.observe(content);
    observer.observe(logo);
    observer.observe(menu);
    if (action) observer.observe(action);
    Array.from(menu.children).forEach((item) => observer.observe(item));
    content.addEventListener("load", measure, true);
    effectiveWindow.addEventListener("resize", measure);
    content.ownerDocument.fonts?.addEventListener("loadingdone", measure);
    measure();
    return () => {
      observer.disconnect();
      content.removeEventListener("load", measure, true);
      effectiveWindow.removeEventListener("resize", measure);
      content.ownerDocument.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [
    config.collapseMenuOnOverflow,
    config.menu,
    forceMobile,
    isScrolled,
    mediaMobile,
    menuBehavior,
  ]);

  useEffect(() => {
    if (!menuCollapsed || isMobile) setPanelOpen(false);
  }, [isMobile, menuCollapsed]);

  useEffect(() => {
    setPanelOpen(false);
  }, [menuBehavior]);

  const bootstrapMenuButton =
    !preview &&
    forceScrolled === undefined &&
    resolvePageHeaderPosition(config) !== "static" &&
    (config.useCustomMenuButton ?? Boolean(config.menuButton)) &&
    Boolean(config.menuButton?.scrolled || config.menuButton?.mobile?.scrolled);

  const desktopScrolledMenuButtonStyle = bootstrapMenuButton
    ? resolveHeaderMenuButtonStyle(config, true, false)
    : undefined;

  const mobileScrolledMenuButtonStyle = bootstrapMenuButton
    ? resolveHeaderMenuButtonStyle(config, true, true)
    : undefined;

  const desktopMenuButtonStyle = resolveHeaderMenuButtonStyle(
    config,
    isScrolled,
    false,
  );

  const mobileMenuButtonStyle = resolveHeaderMenuButtonStyle(
    config,
    isScrolled,
    true,
  );

  const desktopHeaderStyle = resolveHeaderStyle(config, isScrolled, false);
  const mobileHeaderStyle = resolveHeaderStyle(config, isScrolled, true);
  const mobileHeaderItem = config.menu?.find(isMobilePinnedMenuItem);

  // Each menu chrome is shown with CSS, so resolve its appearance directly.
  // Waiting on the viewport flag swaps labels after hydration.
  const resolveItem = (item: MenuItemWithSubMenu, forMobile: boolean) =>
    mergeMenuItemAppearance(item, { isScrolled, isMobile: forMobile });

  const logoFields = (headerStyle: HeaderStyle) => ({
    logo: headerStyle.logo || logo,
    showLogo: headerStyle.showLogo ?? undefined,
    hideName: headerStyle.hideName ?? undefined,
    logoSize: headerStyle.logoSize,
    logoNameFontSize: headerStyle.logoNameFontSize,
    logoNameFontWeight: headerStyle.logoNameFontWeight,
    customLogoText: headerStyle.customLogoText ?? undefined,
  });

  const getLink = (
    item: MenuItem,
    isSidebar: boolean,
    extraClassName?: string,
  ) => {
    switch (item.type) {
      case "spacer":
        return <div className="flex-1" data-header-menu-spacer />;

      case "icon":
        return (
          <Link
            href={item.url}
            className={itemClassName(
              item,
              "no-underline inline-flex gap-2 text-foreground hover:text-foreground/80",
              extraClassName,
            )}
            style={itemColorStyle(item)}
            key={item.url}
          >
            <Icon
              name={item.icon as any}
              className="w-6 h-6"
              aria-label={richTextToString(item.label)}
            />
            {isSidebar && (
              <span className="ml-2">
                <StaticText value={item.label ?? ""} inline />
              </span>
            )}
          </Link>
        );

      case "button":
        return (
          <Link
            button
            variant={item.variant}
            size={item.size}
            key={item.url}
            href={item.url}
            font={item.font}
            fontSize={item.fontSize}
            fontWeight={item.fontWeight}
            className={itemClassName(item, undefined, extraClassName)}
            style={itemColorStyle(item)}
          >
            <LinkRender item={item} />
          </Link>
        );

      case "link":
      default:
        return (
          <Link
            key={item.url}
            variant={item.variant}
            size={item.size}
            font={item.font}
            fontSize={item.fontSize}
            fontWeight={item.fontWeight}
            className={itemClassName(
              item,
              "text-foreground hover:text-foreground/80 transition-colors inline-flex items-center gap-1",
              extraClassName,
            )}
            style={itemColorStyle(item)}
            href={item.url}
          >
            <LinkRender item={item} />
          </Link>
        );
    }
  };

  const renderMenuItem = (
    item: MenuItemWithSubMenu,
    index: number,
    isSidebar: boolean,
  ) => {
    const resolved = resolveItem(item, isSidebar);

    if (resolved.type !== "submenu") {
      return (
        <React.Fragment key={index}>
          {getLink(resolved, isSidebar)}
        </React.Fragment>
      );
    }

    if (isSidebar) {
      return (
        <Accordion type="single" collapsible key={index}>
          <AccordionItem value="item-1" className="border-none">
            <AccordionTrigger
              className={itemClassName(
                resolved,
                "justify-end text-right",
                resolved.hideChevron ? "[&>svg]:hidden" : undefined,
              )}
              style={itemColorStyle(resolved)}
            >
              <LinkRender item={resolved} />
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-2">
              {resolved.children.map((subItem, jndex) => (
                <div key={jndex} className="inline-flex justify-end text-right">
                  {getLink(resolveItem(subItem, true) as MenuItem, true)}
                </div>
              ))}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      );
    }

    return (
      <DropdownMenu key={index} modal={false}>
        <DropdownMenuTrigger
          className={itemClassName(
            resolved,
            "inline-flex gap-1 items-center group cursor-pointer",
          )}
          style={itemColorStyle(resolved)}
        >
          <LinkRender item={resolved} />
          {!resolved.hideChevron && (
            <ChevronDown
              size={16}
              className="group-data-[state=open]:rotate-180 transition-transform"
            />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          sideOffset={8}
          className={cn(
            "rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg",
            resolved.twoColumns
              ? "min-w-[28rem] grid grid-cols-2"
              : "min-w-56 flex flex-col",
          )}
          style={{
            ...pageThemeVariables,
            ...(pageThemeVariables
              ? { fontFamily: "var(--font-primary-value)" }
              : {}),
            backgroundColor: "hsl(var(--value-popover-color, 0 0% 100%))",
            color: "hsl(var(--value-popover-foreground-color, 60 4.9% 12%))",
          }}
        >
          <ReplaceOriginalColors />
          {resolved.children.map((subItem, jndex) => {
            const child = resolveItem(subItem, false) as MenuItem;
            return (
              <DropdownMenuItem
                key={jndex}
                asChild
                className={cn(
                  "mx-0 cursor-pointer rounded-lg px-3 py-2 focus:bg-accent focus:text-accent-foreground",
                  "className" in child ? child.className : undefined,
                )}
              >
                {getLink(
                  child,
                  false,
                  "w-full justify-start text-foreground hover:text-foreground",
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const renderDesktopItems = (measurement = false) =>
    config.menu?.map((item, index) =>
      menuBehavior !== "more" && !measurement ? (
        renderMenuItem(item, index, false)
      ) : (
        <div
          key={index}
          suppressHydrationWarning
          data-header-menu-pinned={
            isMobilePinnedMenuItem(item) ? "" : undefined
          }
          data-header-menu-spacer={item.type === "spacer" ? "" : undefined}
          className={cn(
            "flex items-center shrink-0",
            item.type === "spacer" && "flex-1",
            !measurement &&
              menuCollapsed &&
              menuBehavior === "more" &&
              hiddenMenuItems.includes(index) &&
              "hidden",
          )}
        >
          {renderMenuItem(item, index, false)}
        </div>
      ),
    );

  const renderDrawer = (mobile: boolean) => (
    <Drawer direction="right">
      <HeaderDrawerTrigger
        appearance={mobile ? mobileMenuButtonStyle : desktopMenuButtonStyle}
        initialScrolledAppearance={
          mobile
            ? mobileScrolledMenuButtonStyle
            : desktopScrolledMenuButtonStyle
        }
      />
      <PortalDrawerContent
        className={cn(
          "bg-background flex flex-col h-full mt-24 overflow-hidden fixed bottom-0 right-0 left-auto rounded-none header-mobile-menu-content",
          preview
            ? "min-w-[min(80vw,24rem)] max-w-[min(80vw,24rem)]"
            : "min-w-[80vw] max-w-[80vw]",
        )}
        preview={preview}
      >
        <ReplaceOriginalColors />
        <HeaderDrawerHeader />
        <div className="w-full flex-1 min-h-0 overflow-y-auto overscroll-contain pb-6 px-4">
          <nav className="flex flex-col gap-3 items-end header-mobile-menu-nav">
            {config.menu?.map((item, index) =>
              renderMenuItem(item, index, true),
            )}
          </nav>
        </div>
      </PortalDrawerContent>
    </Drawer>
  );

  const renderMoreButton = () => (
    <HeaderMenuButton
      appearance={desktopMenuButtonStyle}
      initialScrolledAppearance={desktopScrolledMenuButtonStyle}
    />
  );

  const renderDesktopPopover = () => (
    <Popover
      open={panelOpen}
      onOpenChange={(open) => {
        if (open && menuBehavior === "expand") measurePanel();
        setPanelOpen(open);
      }}
      modal={false}
    >
      <PopoverTrigger asChild>
        {menuBehavior === "more" ? (
          renderMoreButton()
        ) : (
          <HeaderMenuButton
            ref={panelTriggerRef}
            appearance={desktopMenuButtonStyle}
            initialScrolledAppearance={desktopScrolledMenuButtonStyle}
          />
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        alignOffset={menuBehavior === "expand" ? panelPlacement.alignOffset : 0}
        sideOffset={menuBehavior === "expand" ? panelPlacement.sideOffset : 8}
        container={portalBody}
        className={cn(
          "max-h-[min(70vh,32rem)] overflow-y-auto max-w-[calc(100vw-2rem)]",
          menuBehavior === "expand" && "w-[min(100vw,1200px)] max-w-[100vw]",
        )}
        style={{
          ...pageThemeVariables,
          ...(menuBehavior === "expand" && panelPlacement.width
            ? { width: panelPlacement.width, boxSizing: "border-box" }
            : {}),
          fontFamily: "var(--font-primary-value)",
          backgroundColor: "hsl(var(--value-popover-color, 0 0% 100%))",
          color: "hsl(var(--value-popover-foreground-color, 60 4.9% 12%))",
        }}
        onClickCapture={(event) => {
          if (preview) {
            blockPreviewLinkNavigation(event);
          } else if ((event.target as Element).closest("a")) {
            setPanelOpen(false);
          }
        }}
        onAuxClickCapture={preview ? blockPreviewLinkNavigation : undefined}
        onKeyDownCapture={preview ? blockPreviewLinkNavigation : undefined}
      >
        <ReplaceOriginalColors />
        <nav
          aria-label={t("header.menu")}
          className="flex flex-col gap-3 items-end header-mobile-menu-nav"
        >
          {config.menu?.map((item, index) =>
            menuBehavior !== "more" ||
            (hiddenMenuItems.includes(index) &&
              !isMobilePinnedMenuItem(item) &&
              item.type !== "spacer")
              ? renderMenuItem(item, index, true)
              : null,
          )}
        </nav>
      </PopoverContent>
    </Popover>
  );

  return (
    <HeaderInternal
      config={config}
      className={className}
      headerId={headerId}
      forceScrolled={forceScrolled}
      onScrolledChange={setIsScrolled}
      isMobile={isMobile}
      preview={preview}
      aboveHeaderContent={aboveHeaderContent}
      aboveHeaderPosition={aboveHeaderPosition}
    >
      <ReplaceOriginalColors />
      <div
        ref={contentRef}
        suppressHydrationWarning
        data-header-overflow-id={
          config.collapseMenuOnOverflow && !preview && forceMobile !== true
            ? overflowId
            : undefined
        }
        className={cn(
          "flex flex-nowrap p-4 flex-row items-center gap-4 header-content",
          config.fullWidthContent ? "w-full" : "container mx-auto",
        )}
      >
        <Logo
          name={name}
          homeHref={homeHref}
          headerId={headerId}
          className={
            config.collapseMenuOnOverflow && forceMobile !== true
              ? forceMobile === false
                ? "shrink-0"
                : "lg:shrink-0"
              : undefined
          }
          {...logoFields(
            forceMobile === true ? mobileHeaderStyle : desktopHeaderStyle,
          )}
          breakpointVariants={
            forceMobile === undefined
              ? {
                  mobile: logoFields(mobileHeaderStyle),
                  desktop: logoFields(desktopHeaderStyle),
                }
              : undefined
          }
        />
        <div
          className={cn(
            "flex-1 min-w-max gap-2 items-center text-base header-menu",
            forceMobile === true && "hidden",
            forceMobile === false &&
              (menuCollapsed && menuBehavior !== "more"
                ? "flex fixed -left-[10000px] top-0 w-max invisible pointer-events-none"
                : "flex"),
            forceMobile === undefined &&
              (menuCollapsed && menuBehavior !== "more"
                ? "hidden lg:flex lg:fixed lg:-left-[10000px] lg:top-0 lg:w-max lg:invisible lg:pointer-events-none"
                : "hidden lg:flex"),
          )}
        >
          <nav
            ref={desktopMenuRef}
            aria-hidden={
              (menuCollapsed && menuBehavior !== "more") || undefined
            }
            inert={(menuCollapsed && menuBehavior !== "more") || undefined}
            className="w-full flex flex-row gap-6 items-center justify-end header-menu-nav"
          >
            {renderDesktopItems()}
          </nav>
        </div>
        <div
          className={cn(
            "ml-auto shrink-0 items-center gap-3 header-mobile-menu",
            forceMobile === true && "flex",
            forceMobile === false && (menuCollapsed ? "flex" : "hidden"),
            forceMobile === undefined &&
              (menuCollapsed ? "flex" : "flex lg:hidden"),
          )}
        >
          {mobileHeaderItem &&
            getLink(
              resolveItem(mobileHeaderItem, true) as MenuItem,
              false,
              "header-mobile-pinned-item",
            )}
          <div
            className={cn(
              forceMobile === true
                ? "block"
                : forceMobile === false
                  ? "hidden"
                  : "block lg:hidden",
            )}
          >
            {renderDrawer(true)}
          </div>
          <div
            className={cn(
              forceMobile === true
                ? "hidden"
                : forceMobile === false
                  ? "block"
                  : "hidden lg:block",
            )}
          >
            {menuBehavior === "drawer"
              ? renderDrawer(false)
              : renderDesktopPopover()}
          </div>
        </div>
        {config.collapseMenuOnOverflow &&
          menuBehavior === "more" &&
          forceMobile !== true && (
            <>
              <nav
                ref={measureMenuRef}
                data-header-measure-menu
                aria-hidden
                inert
                className="fixed -left-[10000px] top-0 invisible pointer-events-none w-max flex flex-row gap-6 items-center justify-end"
              >
                {renderDesktopItems(true)}
              </nav>
              <div
                ref={measureActionRef}
                data-header-measure-action
                aria-hidden
                inert
                className="fixed -left-[10000px] top-0 invisible pointer-events-none w-max flex items-center gap-3"
              >
                {mobileHeaderItem &&
                  getLink(
                    resolveItem(mobileHeaderItem, true) as MenuItem,
                    false,
                  )}
                {renderMoreButton()}
              </div>
            </>
          )}
        {bootstrapMenuButton && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(()=>{const script=document.currentScript,header=script.closest('header'),initial=header?.previousElementSibling;if(!initial?.hasAttribute('data-header-initial-id'))return;const buttons=header.querySelectorAll('[data-menu-button-scrolled-class]');for(const button of buttons){button.headerRestClass=button.className;button.headerRestColor=button.style.color}function update(){if(!initial.isConnected){window.removeEventListener('scroll',update);return}const scrolled=initial.dataset.headerInitialScrolled==='true';for(const button of buttons){button.className=scrolled?button.dataset.menuButtonScrolledClass:button.headerRestClass;button.style.color=scrolled?button.dataset.menuButtonScrolledColor:button.headerRestColor}}update();window.addEventListener('scroll',update,{passive:true})})();`,
            }}
          />
        )}
      </div>
      {config.collapseMenuOnOverflow && !preview && forceMobile !== true && (
        <>
          <style>{`${forceMobile === undefined ? "@media (min-width: 1024px) {" : ""}
            ${
              menuBehavior === "more"
                ? `[data-header-overflow-id="${overflowId}"][data-header-overflow="true"] [data-header-initial-hidden] { display: none !important; }`
                : `[data-header-overflow-id="${overflowId}"][data-header-overflow="true"] > .header-menu {
              display: flex !important; position: fixed !important; left: -10000px !important;
              top: 0 !important; width: max-content !important; visibility: hidden !important; pointer-events: none !important;
            }`
            }
            [data-header-overflow-id="${overflowId}"][data-header-overflow="true"] > .header-mobile-menu { display: flex !important; }
            ${forceMobile === undefined ? "}" : ""}`}</style>
          <script
            ref={initialOverflowScriptRef}
            dangerouslySetInnerHTML={{
              __html: initialHeaderOverflowScript(
                forceMobile === false,
                menuBehavior === "more",
              ),
            }}
          />
        </>
      )}
    </HeaderInternal>
  );
};
