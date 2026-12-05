"use client";

import { X } from "lucide-react";
import React from "react";
import { cn } from "../utils";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "./drawer";

const MOBILE_BREAKPOINT = 768;

type ResponsiveDialogContextValue = {
  isMobile: boolean;
  isReady: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
};

const ResponsiveDialogContext =
  React.createContext<ResponsiveDialogContextValue | null>(null);

function useResponsiveDialog() {
  const context = React.useContext(ResponsiveDialogContext);
  if (!context) {
    throw new Error(
      "ResponsiveDialog components must be used within ResponsiveDialog",
    );
  }

  return context;
}

/** Returns null when not rendered inside ResponsiveDialog. */
function useOptionalResponsiveDialog() {
  return React.useContext(ResponsiveDialogContext);
}

function useIsMobileReady() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(
    undefined,
  );

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };

    mql.addEventListener("change", onChange);
    onChange();

    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}

type ResponsiveDialogProps = React.ComponentProps<typeof Dialog> & {
  shouldScaleBackground?: boolean;
  /** Passed to the mobile Drawer only (vaul). Ignored on desktop Dialog. */
  dismissible?: boolean;
};

function ResponsiveDialog({
  children,
  open: openProp,
  defaultOpen,
  onOpenChange,
  modal,
  shouldScaleBackground = false,
  dismissible,
  ...rest
}: ResponsiveDialogProps) {
  const isMobileValue = useIsMobileReady();
  const isReady = isMobileValue !== undefined;
  const isMobile = !!isMobileValue;
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(
    defaultOpen ?? false,
  );

  const isControlled = openProp !== undefined;
  const open = isControlled ? !!openProp : uncontrolledOpen;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next);
      }

      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const contextValue = React.useMemo(
    () => ({
      isMobile,
      isReady,
      open,
      setOpen,
    }),
    [isMobile, isReady, open, setOpen],
  );

  const content = (
    <ResponsiveDialogContext.Provider value={contextValue}>
      {children}
    </ResponsiveDialogContext.Provider>
  );

  if (!isReady) {
    return content;
  }

  if (isMobile) {
    return (
      <Drawer
        open={open}
        onOpenChange={setOpen}
        shouldScaleBackground={shouldScaleBackground}
        dismissible={dismissible}
        {...rest}
      >
        {content}
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen} modal={modal} {...rest}>
      {content}
    </Dialog>
  );
}

function ResponsiveDialogTrigger({
  asChild,
  children,
  ...props
}: React.ComponentProps<typeof DialogTrigger>) {
  const { isReady, isMobile, setOpen } = useResponsiveDialog();

  if (!isReady) {
    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<{
        onClick?: (event: React.MouseEvent) => void;
      }>;

      return React.cloneElement(child, {
        ...props,
        onClick: (event: React.MouseEvent) => {
          child.props.onClick?.(event);
          if (!event.defaultPrevented) {
            setOpen(true);
          }
        },
      });
    }

    return (
      <button
        type="button"
        {...props}
        onClick={(event) => {
          props.onClick?.(event);
          if (!event.defaultPrevented) {
            setOpen(true);
          }
        }}
      >
        {children}
      </button>
    );
  }

  if (isMobile) {
    return (
      <DrawerTrigger asChild={asChild} {...props}>
        {children}
      </DrawerTrigger>
    );
  }

  return (
    <DialogTrigger asChild={asChild} {...props}>
      {children}
    </DialogTrigger>
  );
}

type ResponsiveDialogContentProps = React.ComponentPropsWithoutRef<
  typeof DialogContent
>;

type MobileContentSlot = "header" | "footer" | "body";

function getMobileContentSlot(child: React.ReactNode): MobileContentSlot {
  if (!React.isValidElement(child)) {
    return "body";
  }

  const type = child.type as { displayName?: string };
  const name = type?.displayName;

  if (
    name === "ResponsiveDialogHeader" ||
    name === "ResponsiveDialogTitle" ||
    name === "ResponsiveDialogDescription"
  ) {
    return "header";
  }

  if (name === "ResponsiveDialogFooter") {
    return "footer";
  }

  return "body";
}

function partitionMobileContent(children: React.ReactNode) {
  const header: React.ReactNode[] = [];
  const body: React.ReactNode[] = [];
  const footer: React.ReactNode[] = [];

  React.Children.forEach(children, (child) => {
    if (child == null || child === false) return;

    const slot = getMobileContentSlot(child);
    if (slot === "header") header.push(child);
    else if (slot === "footer") footer.push(child);
    else body.push(child);
  });

  return { header, body, footer };
}

function ResponsiveDialogHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const { isReady, isMobile } = useResponsiveDialog();

  if (!isReady) {
    return null;
  }

  if (isMobile) {
    return (
      <DrawerHeader
        className={cn("gap-1.5 p-0 text-left", className)}
        {...props}
      />
    );
  }

  return <DialogHeader className={className} {...props} />;
}

ResponsiveDialogHeader.displayName = "ResponsiveDialogHeader";

function ResponsiveDialogFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const { isReady, isMobile } = useResponsiveDialog();

  if (!isReady) {
    return null;
  }

  if (isMobile) {
    return (
      <DrawerFooter
        className={cn("gap-2 p-0", className, "flex-col")}
        {...props}
      />
    );
  }

  return <DialogFooter className={className} {...props} />;
}

ResponsiveDialogFooter.displayName = "ResponsiveDialogFooter";

const ResponsiveDialogTitle = React.forwardRef<
  HTMLHeadingElement,
  React.ComponentPropsWithoutRef<typeof DialogTitle>
>(({ className, ...props }, ref) => {
  const { isReady, isMobile } = useResponsiveDialog();

  if (!isReady) {
    return null;
  }

  if (isMobile) {
    return <DrawerTitle ref={ref} className={className} {...props} />;
  }

  return <DialogTitle ref={ref} className={className} {...props} />;
});

ResponsiveDialogTitle.displayName = "ResponsiveDialogTitle";

const ResponsiveDialogDescription = React.forwardRef<
  HTMLParagraphElement,
  React.ComponentPropsWithoutRef<typeof DialogDescription>
>(({ className, ...props }, ref) => {
  const { isReady, isMobile } = useResponsiveDialog();

  if (!isReady) {
    return null;
  }

  if (isMobile) {
    return <DrawerDescription ref={ref} className={className} {...props} />;
  }

  return <DialogDescription ref={ref} className={className} {...props} />;
});

ResponsiveDialogDescription.displayName = "ResponsiveDialogDescription";

const ResponsiveDialogContent = React.forwardRef<
  HTMLDivElement,
  ResponsiveDialogContentProps
>(
  (
    {
      className,
      children,
      overlayVariant,
      closeClassName,
      noClose,
      container,
      ...props
    },
    ref,
  ) => {
    const { isReady, isMobile } = useResponsiveDialog();

    if (!isReady) {
      return null;
    }

    if (isMobile) {
      const { header, body, footer } = partitionMobileContent(children);

      return (
        <DrawerContent
          ref={ref}
          handle
          container={container}
          className={cn(
            "inset-x-0 mx-auto flex max-h-[85vh] w-full max-w-lg flex-col gap-4 overflow-hidden p-6",
            className,
            // Dialog callers often pass translate-y hacks; keep the drawer bottom-anchored.
            "translate-y-0",
          )}
          {...props}
        >
          {header.length > 0 ? (
            <div className="shrink-0 space-y-1.5">{header}</div>
          ) : null}
          {body.length > 0 ? (
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain">
              {body}
            </div>
          ) : null}
          {footer.length > 0 ? <div className="shrink-0">{footer}</div> : null}
          {!noClose ? (
            <DrawerClose
              data-dialog-close=""
              className={cn(
                "absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none",
                closeClassName,
              )}
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </DrawerClose>
          ) : null}
        </DrawerContent>
      );
    }

    return (
      <DialogContent
        ref={ref}
        className={className}
        overlayVariant={overlayVariant}
        closeClassName={closeClassName}
        noClose={noClose}
        container={container}
        {...props}
      >
        {children}
      </DialogContent>
    );
  },
);

ResponsiveDialogContent.displayName = "ResponsiveDialogContent";

function ResponsiveDialogClose({
  asChild,
  children,
  ...props
}: React.ComponentProps<typeof DialogClose>) {
  const { isReady, isMobile } = useResponsiveDialog();

  if (!isReady) {
    return null;
  }

  if (isMobile) {
    return (
      <DrawerClose asChild={asChild} {...props}>
        {children}
      </DrawerClose>
    );
  }

  return (
    <DialogClose asChild={asChild} {...props}>
      {children}
    </DialogClose>
  );
}

export {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
  useOptionalResponsiveDialog,
  useResponsiveDialog,
};
