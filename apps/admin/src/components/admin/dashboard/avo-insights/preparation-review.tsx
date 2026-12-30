"use client";
import { AppInsightMaterialViews } from "@hacado/app-store/insight-materials";
import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  isInsightPreparationRunning,
  type InsightEmailAction,
  type InsightMaterialPreferences,
  type InsightPreparation,
  type InsightTarget,
} from "@hacado/types/avo-insights";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { useTimeZone } from "@hacado/ui/context";
import { Markdown } from "@hacado/ui/markdown";
import { LoaderCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CoreMaterialPreview, coreMaterialViews } from "./core-material-views";
import { InsightMaterialResourceSummary } from "./material-providers";

export function PreparationReview({
  preparation: p,
  previewVersion,
  emailAction,
  target,
  materialPreferences,
  preparing,
  onEmailSent,
  busy,
  allowActions,
  label,
  onExecute,
  onRetry,
  onRegenerate,
}: {
  preparation: InsightPreparation;
  previewVersion: string;
  emailAction: InsightEmailAction;
  target?: InsightTarget;
  materialPreferences?: InsightMaterialPreferences;
  preparing: boolean;
  onEmailSent: () => void;
  busy: boolean;
  allowActions: boolean;
  label: (key: string) => string;
  onExecute: (action: "save") => void;
  onRetry: () => void;
  onRegenerate: () => void;
}) {
  const tAll = useI18n();
  const locale = useLocale();
  const timeZone = useTimeZone();
  const material = coreMaterialViews[p.asset];
  const appPresentation =
    p.result?.presentation?.kind === "app" ? p.result.presentation : undefined;

  const AppMaterial = appPresentation
    ? AppInsightMaterialViews[appPresentation.appName]
    : undefined;

  return (
    <article className="space-y-3 rounded-xl border p-4">
      <p className="text-xs text-muted-foreground">
        <time dateTime={new Date(p.createdAt).toISOString()}>
          {new Intl.DateTimeFormat(locale, {
            dateStyle: "medium",
            timeStyle: "medium",
            timeZone,
          }).format(new Date(p.createdAt))}
        </time>
      </p>
      <div className="flex items-center gap-2 justify-between">
        <h3 className="font-medium">
          {material?.templateTitle && emailAction === "template"
            ? label(material.templateTitle!)
            : p.material
              ? tAll(p.material.label)
              : label(`assets.${p.asset}`)}{" "}
        </h3>
        <Badge
          size="xs"
          className="px-2 py-1"
          variant={
            p.status === "ready"
              ? "success"
              : p.status === "failed"
                ? "error"
                : p.status === "preparing"
                  ? "warning"
                  : "secondary"
          }
          aria-live="polite"
        >
          {p.status === "preparing" && (
            <LoaderCircle className="size-3 animate-spin" />
          )}
          {label(
            p.status === "ready"
              ? "ready"
              : p.status === "failed"
                ? "failed"
                : p.status === "queued"
                  ? "preparationQueued"
                  : "preparing",
          )}
        </Badge>
      </div>
      {p.error && (
        <p role="alert" className="text-sm text-destructive">
          {tAll.has(p.error as never) ? tAll(p.error as never) : p.error}
        </p>
      )}
      {(p.status === "failed" ||
        (["queued", "preparing"].includes(p.status) &&
          !isInsightPreparationRunning(p))) && (
        <Button
          size="sm"
          disabled={busy || preparing || !allowActions}
          variant="outline"
          onClick={onRetry}
        >
          {label("retry")}
        </Button>
      )}
      {p.status === "ready" && AppMaterial && (
        <AppMaterial
          preparation={p}
          target={target}
          preferredAction={materialPreferences?.[p.asset]?.preferredAction}
          busy={busy}
          allowActions={allowActions}
          onSave={() => onExecute("save")}
          section="preview"
        />
      )}
      {p.status === "ready" && (
        <>
          <CoreMaterialPreview
            preparation={p}
            previewVersion={previewVersion}
            label={label}
          />
          {/* The same authenticated endpoint renders a private design; no public asset is created. */}
          {p.result?.presentation?.kind === "image" && (
            <Image
              className="w-full rounded-lg border"
              width={800}
              height={500}
              unoptimized
              style={{ height: "auto" }}
              alt={p.material ? tAll(p.material.label) : label("preview")}
              src={`/api/avo/insights/preview?id=${encodeURIComponent(p._id)}`}
            />
          )}
          {p.result?.presentation?.kind === "markdown" && (
            <div className="max-h-[32rem] space-y-4 overflow-auto">
              <h4 className="font-display text-xl font-medium">
                {p.result.presentation.title}
              </h4>
              <Markdown
                markdown={p.result.presentation.markdown}
                prose="simple"
              />
            </div>
          )}
          <InsightMaterialResourceSummary preparation={p} />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy || preparing || !allowActions}
              onClick={onRegenerate}
            >
              {label("regenerate")}
            </Button>
            {AppMaterial ? (
              <AppMaterial
                preparation={p}
                target={target}
                preferredAction={
                  materialPreferences?.[p.asset]?.preferredAction
                }
                busy={busy}
                allowActions={allowActions}
                onSave={() => onExecute("save")}
                section="actions"
              />
            ) : p.result?.editHref ? (
              <Button size="sm" variant="outline" asChild>
                <Link href={p.result.editHref}>{label("openEditor")}</Link>
              </Button>
            ) : (
              material?.save !== false && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || !allowActions}
                  onClick={() => onExecute("save")}
                >
                  {label(material?.saveLabel ?? "save")}
                </Button>
              )
            )}
            {material?.Actions && (
              <material.Actions
                preparation={p}
                emailAction={emailAction}
                target={target}
                busy={busy}
                allowActions={allowActions}
                label={label}
                onEmailSent={onEmailSent}
              />
            )}
          </div>
        </>
      )}
    </article>
  );
}
