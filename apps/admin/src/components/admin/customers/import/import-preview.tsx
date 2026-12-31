"use client";

import type { I18nFn } from "@hacado/i18n";
import { useI18n } from "@hacado/i18n/client";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@hacado/ui/card";
import { cn } from "@hacado/ui/cn";
import { Link } from "@hacado/ui/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@hacado/ui/table";
import { formatCustomerBirthDate } from "./import-date";
import type { Field } from "./import-fields";
import type { ImportPreviewRow, ImportRowError } from "./import-rows";

export function CustomerImportPreview({
  rows,
  fieldLabels,
  onBack,
  onStartOver,
  onImport,
}: {
  rows: ImportPreviewRow[];
  fieldLabels: Record<Field, string>;
  onBack: () => void;
  onStartOver: () => void;
  onImport: () => void;
}) {
  const t = useI18n("admin");
  const readyCount = rows.filter((row) => row.status.kind === "ready").length;
  const duplicateCount = rows.filter(
    (row) =>
      row.status.kind === "duplicate" || row.status.kind === "duplicateFile",
  ).length;

  const invalidCount = rows.filter(
    (row) => row.status.kind === "invalid",
  ).length;

  const importReady = readyCount > 0;

  return (
    <div className="flex w-full flex-col gap-4 pb-4">
      <Card>
        <CardHeader className="gap-1">
          <CardTitle variant="section">
            {t("customerImport.previewTitle")}
          </CardTitle>
          <CardDescription>
            {t("customerImport.previewDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {t("customerImport.previewSummary", {
              ready: readyCount,
              duplicates: duplicateCount,
              invalid: invalidCount,
            })}
          </p>
          <Table className="text-sm">
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">
                  {t("customerImport.row")}
                </TableHead>
                <TableHead>{fieldLabels.name}</TableHead>
                <TableHead>{fieldLabels.email}</TableHead>
                <TableHead>{fieldLabels.phone}</TableHead>
                <TableHead>{fieldLabels.dateOfBirth}</TableHead>
                <TableHead>{t("customerImport.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <PreviewTableRow
                  key={row.rowNumber}
                  row={row}
                  fieldLabels={fieldLabels}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
        <CardFooter className="flex flex-col items-stretch gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {readyCount
              ? t("customerImport.importReadyHint", { count: readyCount })
              : t("customerImport.noReady")}
          </p>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <Button variant="outline" onClick={onStartOver}>
              {t("customerImport.startOver")}
            </Button>
            <Button variant="outline" onClick={onBack}>
              {t("customerImport.backToMapping")}
            </Button>
            <Button disabled={!importReady} onClick={onImport}>
              {t("customerImport.importReady", { count: readyCount })}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}

function PreviewTableRow({
  row,
  fieldLabels,
}: {
  row: ImportPreviewRow;
  fieldLabels: Record<Field, string>;
}) {
  const t = useI18n("admin");
  const status = row.status;
  const invalid = status.kind === "invalid";
  const ignored =
    status.kind === "duplicate" || status.kind === "duplicateFile";

  return (
    <TableRow
      className={cn(
        invalid && "bg-destructive/5 hover:bg-destructive/10",
        ignored && "bg-muted/40 text-muted-foreground",
      )}
    >
      <TableCell className="tabular-nums">{row.rowNumber}</TableCell>
      <TableCell className={cn("font-medium", ignored && "line-through")}>
        {row.name || "—"}
      </TableCell>
      <TableCell className={cn(ignored && "line-through")}>
        {row.email || "—"}
      </TableCell>
      <TableCell className={cn("tabular-nums", ignored && "line-through")}>
        {row.phone || "—"}
      </TableCell>
      <TableCell className={cn("tabular-nums", ignored && "line-through")}>
        {row.dateOfBirth ? formatCustomerBirthDate(row.dateOfBirth) : "—"}
      </TableCell>
      <TableCell>
        <div className="flex max-w-sm flex-col gap-1">
          {status.kind === "ready" && (
            <Badge size="sm" variant="success">
              {t("customerImport.willImport")}
            </Badge>
          )}
          {ignored && (
            <Badge size="sm" variant="warning">
              {t("customerImport.ignored")}
            </Badge>
          )}
          {invalid && (
            <Badge size="sm" variant="error">
              {t("customerImport.wontImport")}
            </Badge>
          )}
          {status.kind === "duplicate" && (
            <p>
              {t("customerImport.duplicateExisting")}{" "}
              <Link
                href={`/dashboard/customers/${status.customer.id}`}
                variant="underline"
                className="text-foreground"
              >
                {status.customer.name}
              </Link>
            </p>
          )}
          {status.kind === "duplicateFile" && (
            <p>
              {t("customerImport.duplicateFile", { row: status.rowNumber })}
            </p>
          )}
          {invalid && (
            <>
              <p>{t("customerImport.wontImportReason")}</p>
              <ul className="list-disc pl-4 text-destructive">
                {status.errors.map((error, index) => (
                  <li key={index}>{errorMessage(error, t, fieldLabels)}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function errorMessage(
  error: ImportRowError,
  t: I18nFn<"admin">,
  fieldLabels: Record<Field, string>,
) {
  if (error.type === "name") {
    return t("customerImport.errors.missingName");
  }

  if (error.type === "phone") {
    return t("customerImport.errors.phone");
  }

  if (error.type === "date") {
    return t("customerImport.errors.date");
  }

  return t("customerImport.errors.invalidFields", {
    fields: error.fields
      .map((field) => fieldLabels[field as Field] || field)
      .join(", "),
  });
}
