"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import React from "react";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

type LocationSettings = {
  locationName?: string;
};

export const GoogleBusinessProfileLocationGate: React.FC<{
  appId: string;
  children: React.ReactNode;
}> = ({ appId, children }) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const [loaded, setLoaded] = React.useState(false);
  const [hasLocation, setHasLocation] = React.useState(false);

  React.useEffect(() => {
    const load = async () => {
      try {
        const selected = await appsApi.callAdminApp<LocationSettings>(
          appId,
          "location",
          { method: "GET" },
        );

        setHasLocation(Boolean(selected?.locationName));
      } catch (error) {
        console.error(error);
        toast.error(t("toast.request_error"));
      } finally {
        setLoaded(true);
      }
    };

    void load();
  }, [appId]);

  if (!loaded) {
    return (
      <div className="flex justify-center py-8">
        <Spinner />
      </div>
    );
  }

  if (!hasLocation) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("form.locationRequired")}
      </p>
    );
  }

  return <>{children}</>;
};
