"use client";

import { useI18n } from "@hacado/i18n/client";
import { IdName } from "@hacado/types/services";
import { Button } from "@hacado/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@hacado/ui/dialog";
import { Link } from "@hacado/ui/link";
import { ScrollArea } from "@hacado/ui/scroll-area";
import type { MouseEvent } from "react";

export function CatalogRelatedItemsDialog({
  title,
  items,
  hrefFor,
  triggerLabel,
}: {
  title: string;
  items: IdName[];
  hrefFor: (item: IdName) => string;
  triggerLabel: string;
}) {
  const t = useI18n("admin");
  const count = items.length;

  const stopCardNavigation = (event: MouseEvent) => {
    event.stopPropagation();
  };

  const trigger = (
    <Button
      type="button"
      variant={count ? "link-dashed" : "link"}
      size="sm"
      disabled={!count}
      className="relative z-10 h-auto p-0 pointer-events-auto"
      onClick={stopCardNavigation}
    >
      {triggerLabel}
    </Button>
  );

  if (!count) {
    return trigger;
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        onClick={stopCardNavigation}
        onPointerDown={stopCardNavigation}
      >
        <DialogTitle>{title}</DialogTitle>
        <ScrollArea className="max-h-64">
          <ul>
            {items.map((item) => (
              <li key={item._id}>
                <Link
                  href={hrefFor(item)}
                  variant="underline"
                  size="sm"
                  className="pointer-events-auto"
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
        </ScrollArea>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {t("common.buttons.close")}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
