"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import type { AskUserInputRenderer } from "@hacado/ui-admin-kit/ai";
import { Skeleton } from "@hacado/ui/skeleton";
import { useEffect, useState } from "react";
import { GIFT_CARD_STUDIO_APP_NAME } from "../const";
import { DesignSelector } from "../purchases/components/design-selector";
import {
  GiftCardStudioAdminKeys,
  GiftCardStudioAdminNamespace,
  giftCardStudioAdminNamespace,
} from "../translations/types";

function GiftCardDesignAskUserField(props: {
  value: string;
  onChange: (value: string, label?: string) => void;
  disabled?: boolean;
}) {
  const t = useI18n<GiftCardStudioAdminNamespace, GiftCardStudioAdminKeys>(
    giftCardStudioAdminNamespace,
  );

  const [appId, setAppId] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing">(
    "loading",
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const apps = await appsApi.getAppsByName(GIFT_CARD_STUDIO_APP_NAME);
        const first = apps[0];

        if (cancelled) return;

        if (!first?._id) {
          setAppId(null);
          setStatus("missing");
          return;
        }

        setAppId(first._id);
        setStatus("ready");
      } catch {
        if (cancelled) return;

        setAppId(null);
        setStatus("missing");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "loading") {
    return <Skeleton className="min-w-32 max-w-64 w-full h-7" />;
  }

  if (status === "missing" || !appId) {
    return (
      <p className="text-muted-foreground text-[11px]">
        {t("designer.ai.tools.designNotInstalled")}
      </p>
    );
  }

  return (
    <DesignSelector
      appId={appId}
      value={props.value}
      disabled={props.disabled}
      onItemSelect={(next) => props.onChange(next)}
      onValueChange={(design) => {
        if (!design) return;

        props.onChange(design._id, design.name);
      }}
    />
  );
}

export const GiftCardStudioAskUserInputs: Record<string, AskUserInputRenderer> =
  {
    giftCardDesign: (_input, value, onChange, disabled) => (
      <GiftCardDesignAskUserField
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    ),
  };
