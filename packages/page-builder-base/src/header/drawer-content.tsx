"use client";

import { usePortalContext } from "@hacado/builder/portal";
import { useI18n } from "@hacado/i18n/client";
import { Button, buttonVariants } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import {
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@hacado/ui/drawer";
import { textVariants } from "@hacado/ui/text";
import { Menu, X } from "lucide-react";
import React from "react";
import { usePageThemeVariables } from "../context/page-theme";
import { ReplaceOriginalColors } from "../helpers/replace-original-colors";
import { getColorStyle } from "../style/helpers/colors";
import { blockPreviewLinkNavigation } from "./preview-navigation";
import { resolveHeaderMenuButtonStyle } from "./resolve-style";

export const PortalDrawerContent = ({
  className,
  children,
  preview,
}: {
  className: string;
  children: React.ReactNode;
  preview?: boolean;
}) => {
  const { body } = usePortalContext();
  const pageThemeVariables = usePageThemeVariables();
  return (
    <DrawerContent
      className={className}
      style={
        pageThemeVariables
          ? { ...pageThemeVariables, fontFamily: "var(--font-primary-value)" }
          : undefined
      }
      container={body}
      onClickCapture={preview ? blockPreviewLinkNavigation : undefined}
      onAuxClickCapture={preview ? blockPreviewLinkNavigation : undefined}
      onKeyDownCapture={preview ? blockPreviewLinkNavigation : undefined}
    >
      <ReplaceOriginalColors />
      {children}
    </DrawerContent>
  );
};

export const HeaderDrawerHeader = () => {
  const t = useI18n("translation");
  return (
    <DrawerHeader className="flex flex-row gap-2 items-center shrink-0">
      <DrawerTitle className="text-base">{t("header.menu")}</DrawerTitle>
      <DrawerClose asChild className="">
        <Button
          variant="ghost"
          size="icon"
          className="w-fit ml-auto"
          aria-label={t("header.close")}
        >
          <X />
        </Button>
      </DrawerClose>
    </DrawerHeader>
  );
};

type MenuButtonAppearance = ReturnType<typeof resolveHeaderMenuButtonStyle>;

export const HeaderMenuButton = React.forwardRef<
  HTMLButtonElement,
  {
    appearance?: MenuButtonAppearance;
    initialScrolledAppearance?: MenuButtonAppearance;
  }
>(({ appearance, initialScrolledAppearance, ...props }, ref) => {
  const t = useI18n("translation");
  return (
    <Button
      {...props}
      ref={ref}
      variant={appearance?.variant ?? "outline"}
      size={appearance?.size ?? undefined}
      className={cn(
        !appearance?.variant && "text-foreground",
        appearance?.className,
      )}
      style={
        appearance?.textColor
          ? { color: getColorStyle(appearance.textColor) }
          : undefined
      }
      aria-label={t("header.menu")}
      suppressHydrationWarning
      data-menu-button-scrolled-class={
        initialScrolledAppearance
          ? cn(
              textVariants({}),
              buttonVariants({
                variant: initialScrolledAppearance.variant ?? "outline",
                size: initialScrolledAppearance.size ?? undefined,
              }),
              !initialScrolledAppearance.variant && "text-foreground",
              initialScrolledAppearance.className,
            )
          : undefined
      }
      data-menu-button-scrolled-color={
        initialScrolledAppearance
          ? initialScrolledAppearance.textColor
            ? getColorStyle(initialScrolledAppearance.textColor)
            : ""
          : undefined
      }
    >
      <Menu />
    </Button>
  );
});

HeaderMenuButton.displayName = "HeaderMenuButton";

export const HeaderDrawerTrigger = ({
  appearance,
  initialScrolledAppearance,
}: {
  appearance?: MenuButtonAppearance;
  initialScrolledAppearance?: MenuButtonAppearance;
}) => (
  <DrawerTrigger asChild>
    <HeaderMenuButton
      appearance={appearance}
      initialScrolledAppearance={initialScrolledAppearance}
    />
  </DrawerTrigger>
);
