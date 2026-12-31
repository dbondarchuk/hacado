"use client";

import {
  chunkItems,
  CUSTOMER_IMPORT_BATCH_SIZE,
  type CustomerImportProgressCode,
} from "@/lib/customers-import";
import { useI18n } from "@hacado/i18n/client";
import { EmptyState } from "@hacado/ui-admin/empty-state";
import { SwitchCard } from "@hacado/ui-admin/switch-card";
import { Alert, AlertDescription } from "@hacado/ui/alert";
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
import { CountrySelect } from "@hacado/ui/country-select";
import { DndFileInput } from "@hacado/ui/dnd-file-input";
import { Label } from "@hacado/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { Spinner } from "@hacado/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@hacado/ui/table";
import { FileSpreadsheet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { parseCustomerImportCsv } from "./import-csv";
import {
  formatCustomerBirthDate,
  parseCustomerBirthDate,
  type DateOrder,
} from "./import-date";
import {
  detectCustomerImportHeader,
  suggestCustomerImportMapping,
  type Field,
} from "./import-fields";
import { CustomerImportPreview } from "./import-preview";
import {
  importPayload,
  mapCustomerImportRows,
  toPreviewRows,
  type ImportDuplicate,
  type ImportPreviewRow,
} from "./import-rows";
import { CustomerImportRun, type ImportResult } from "./import-run";
import { importCustomerBatch } from "./import-stream";

const fields: Field[] = [
  "ignore",
  "id",
  "name",
  "firstName",
  "lastName",
  "email",
  "phone",
  "dateOfBirth",
  "note",
];

class ImportError extends Error {}

function SampleValue({
  value,
  field,
  dateOrder,
  invalidDate,
}: {
  value?: string;
  field: Field;
  dateOrder: DateOrder;
  invalidDate: string;
}) {
  if (!value) {
    return <span className="text-muted-foreground">—</span>;
  }

  if (field !== "dateOfBirth") {
    return (
      <span className="truncate" title={value}>
        {value}
      </span>
    );
  }

  const date = parseCustomerBirthDate(value, dateOrder);
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="truncate text-muted-foreground" title={value}>
        {value}
      </span>
      {date ? (
        <span className="tabular-nums">{formatCustomerBirthDate(date)}</span>
      ) : (
        <span className="text-destructive">{invalidDate}</span>
      )}
    </div>
  );
}

export function CustomerImport() {
  const router = useRouter();
  const t = useI18n("admin");
  const dateOrderId = useId();
  const sequence = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const fieldLabels: Record<Field, string> = {
    ignore: t("customerImport.fields.ignore"),
    id: t("customerImport.fields.id"),
    name: t("customerImport.fields.name"),
    firstName: t("customerImport.fields.firstName"),
    lastName: t("customerImport.fields.lastName"),
    email: t("customerImport.fields.email"),
    phone: t("customerImport.fields.phone"),
    dateOfBirth: t("customerImport.fields.dateOfBirth"),
    note: t("customerImport.fields.note"),
  };

  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<string[][]>([]);
  const [header, setHeader] = useState(true);
  const [mapping, setMapping] = useState<Field[]>([]);
  const [country, setCountry] = useState("US");
  const [dateOrder, setDateOrder] = useState<DateOrder>("auto");
  const [results, setResults] = useState<ImportResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"map" | "preview" | "progress" | "done">(
    "map",
  );

  const [previewRows, setPreviewRows] = useState<ImportPreviewRow[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const data = header ? rows.slice(1) : rows;
  const mapped = mapping.filter((field) => field !== "ignore");
  const duplicateMapping = new Set(mapped).size !== mapped.length;
  const hasName =
    mapped.includes("name") ||
    mapped.includes("firstName") ||
    mapped.includes("lastName");

  const hasEmail = mapped.includes("email");
  const hasPhone = mapped.includes("phone");
  const locked = busy || checkingDuplicates;
  const missingRequired = !hasName || !hasEmail || !hasPhone;
  const canContinue =
    !locked && !duplicateMapping && !missingRequired && data.length > 0;

  function applyRows(selected: string[][]) {
    const hasHeader = detectCustomerImportHeader(selected);
    setRows(selected);
    setMapping(suggestCustomerImportMapping(selected, hasHeader));
    setHeader(hasHeader);
    setResults([]);
    setBusy(false);
    setStep("map");
    setPreviewRows([]);
  }

  function startOver() {
    sequence.current++;
    abort.current?.abort();
    setFile(undefined);
    setError("");
    setLoading(false);
    setRows([]);
    setMapping([]);
    setHeader(true);
    setResults([]);
    setBusy(false);
    setStep("map");
    setPreviewRows([]);
    setCheckingDuplicates(false);
  }

  async function choose(files: File[]) {
    const current = ++sequence.current;
    const selected = files[0];
    setFile(undefined);
    setError("");
    setLoading(false);
    if (!selected || !/\.csv$/i.test(selected.name)) {
      setError(t("customerImport.errors.fileType"));
      return;
    }

    if (selected.size > 5 * 1024 * 1024) {
      setError(t("customerImport.errors.fileSize"));
      return;
    }

    setFile(selected);
    setLoading(true);
    try {
      const text = await selected.text();
      if (current !== sequence.current) return;

      const parsed = parseCustomerImportCsv(text);
      if ("error" in parsed) {
        const messages = {
          csv: t("customerImport.errors.csv"),
          empty: t("customerImport.errors.empty"),
          columns: t("customerImport.errors.columns"),
        };

        setError(messages[parsed.error]);
        return;
      }

      applyRows(parsed.rows);
    } catch {
      if (current === sequence.current) {
        setError(t("customerImport.errors.read"));
      }
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }

  async function openPreview() {
    setError("");
    setCheckingDuplicates(true);
    setResults([]);

    try {
      const mapped = mapCustomerImportRows(
        data,
        mapping,
        header,
        country,
        dateOrder,
      );

      const lookups = mapped
        .filter((row) => !row.errors.length)
        .map((row) => ({
          key: String(row.rowNumber),
          id: row.sourceId,
          email: row.email,
          phone: row.phone,
        }));

      const existing = new Map<number, ImportDuplicate>();
      if (lookups.length) {
        const response = await fetch("/api/customers/import/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lookups }),
        });

        if (!response.ok) {
          throw new ImportError(t("customerImport.errors.check"));
        }

        const payload = (await response.json()) as {
          duplicates?: { key: string; id: string; name: string }[];
        };

        for (const duplicate of payload.duplicates || []) {
          existing.set(Number(duplicate.key), {
            id: duplicate.id,
            name: duplicate.name,
          });
        }
      }

      setPreviewRows(toPreviewRows(mapped, existing));
      setStep("preview");
    } catch {
      setError(t("customerImport.errors.check"));
    } finally {
      setCheckingDuplicates(false);
    }
  }

  async function runImport() {
    const ready = previewRows.filter((row) => row.status.kind === "ready");
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setStep("progress");
    setBusy(true);
    setResults([]);
    const next: ImportResult[] = [];
    const messages: Record<CustomerImportProgressCode, string> = {
      duplicate: t("customerImport.errors.duplicate"),
      failed: t("customerImport.errors.failed"),
      invalid_request: t("customerImport.errors.failed"),
    };

    try {
      for (const batch of chunkItems(ready, CUSTOMER_IMPORT_BATCH_SIZE)) {
        if (controller.signal.aborted) return;

        await importCustomerBatch(
          batch.map((row) => ({
            row: row.rowNumber,
            customer: importPayload(row),
            sourceId: row.sourceId,
          })),
          {
            signal: controller.signal,
            onProgress: (event) => {
              next.push({
                row: event.row,
                success: event.ok,
                message: event.ok ? "" : messages[event.code || "failed"],
              });

              setResults([...next]);
            },
          },
        );
      }
    } catch (cause) {
      if (controller.signal.aborted) return;

      const remaining = ready.filter(
        (row) => !next.some((result) => result.row === row.rowNumber),
      );

      const message =
        cause instanceof Error && cause.message === "disconnected"
          ? t("customerImport.errors.disconnected")
          : t("customerImport.errors.failed");

      for (const row of remaining) {
        next.push({ row: row.rowNumber, message, success: false });
      }

      setResults([...next]);
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false);
        setStep("done");
        router.refresh();
      }
    }
  }

  if (step === "progress" || step === "done") {
    return (
      <CustomerImportRun
        total={previewRows.filter((row) => row.status.kind === "ready").length}
        results={results}
        done={step === "done"}
        onStartOver={startOver}
      />
    );
  }

  if (step === "preview") {
    return (
      <CustomerImportPreview
        rows={previewRows}
        fieldLabels={fieldLabels}
        onBack={() => {
          setStep("map");
          setResults([]);
        }}
        onStartOver={startOver}
        onImport={runImport}
      />
    );
  }

  if (!rows.length) {
    return (
      <EmptyState
        title={t("customerImport.noFile")}
        description={t("customerImport.uploadDescription")}
        icon={<FileSpreadsheet className="size-7 text-primary" />}
        action={
          <div className="flex w-full max-w-lg flex-col gap-3 text-left">
            <DndFileInput
              value={file ? [file] : []}
              onChange={choose}
              accept={{ "text/csv": [".csv"] }}
              aria-label={t("customerImport.file")}
            />
            {loading && (
              <p className="text-sm text-muted-foreground">
                {t("customerImport.checking")}
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        }
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 pb-4">
      <Card>
        <CardHeader className="gap-1">
          <CardTitle variant="section">{t("customerImport.options")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <SwitchCard
            noCard
            className="rounded-md bg-muted/40 p-3"
            label={t("customerImport.header")}
            checked={header}
            disabled={locked}
            onCheckedChange={(checked) => {
              setHeader(checked);
              setMapping(suggestCustomerImportMapping(rows, checked));
            }}
          />
          <p className="text-sm text-muted-foreground">
            {t("customerImport.mappingSuggestions")}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div
              className={
                mapped.includes("dateOfBirth")
                  ? "space-y-2"
                  : "space-y-2 sm:col-span-2"
              }
            >
              <Label>{t("customerImport.country")}</Label>
              <CountrySelect
                value={country}
                onValueChange={setCountry}
                disabled={locked}
                label={t("customerImport.country")}
                listClassName="w-full"
              />
            </div>
            {mapped.includes("dateOfBirth") && (
              <div className="space-y-2">
                <Label htmlFor={dateOrderId}>
                  {t("customerImport.dateOrder")}
                </Label>
                <Select
                  value={dateOrder}
                  disabled={locked}
                  onValueChange={(value) => setDateOrder(value as DateOrder)}
                >
                  <SelectTrigger id={dateOrderId}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">
                      {t("customerImport.dateAuto")}
                    </SelectItem>
                    <SelectItem value="dmy">
                      {t("customerImport.dateDmy")}
                    </SelectItem>
                    <SelectItem value="mdy">
                      {t("customerImport.dateMdy")}
                    </SelectItem>
                    <SelectItem value="ymd">
                      {t("customerImport.dateYmd")}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  {t("customerImport.dateHelp")}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <CardTitle variant="section">
                {t("customerImport.mapping")}
              </CardTitle>
              <CardDescription>
                {t("customerImport.rowInfo", { count: data.length })}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge size="sm" variant={hasName ? "success" : "outline"}>
                {fieldLabels.name}
              </Badge>
              <Badge size="sm" variant={hasEmail ? "success" : "outline"}>
                {fieldLabels.email}
              </Badge>
              <Badge size="sm" variant={hasPhone ? "success" : "outline"}>
                {fieldLabels.phone}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {duplicateMapping && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("customerImport.duplicateMapping")}
              </AlertDescription>
            </Alert>
          )}
          {mapped.includes("id") && (
            <Alert>
              <AlertDescription>{t("customerImport.idHelp")}</AlertDescription>
            </Alert>
          )}
          <Alert>
            <AlertDescription>
              {t("customerImport.marketingIgnored")}
            </AlertDescription>
          </Alert>
          <Table className="text-sm">
            <TableHeader>
              <TableRow>
                <TableHead>{t("customerImport.column")}</TableHead>
                <TableHead>{t("customerImport.importAs")}</TableHead>
                <TableHead>{t("customerImport.sample")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: width }, (_, i) => {
                const field = mapping[i] || "ignore";
                const ignored = field === "ignore";
                const duplicated =
                  field !== "ignore" &&
                  mapping.filter((value) => value === field).length > 1;

                return (
                  <TableRow
                    key={i}
                    className={ignored ? "text-muted-foreground" : undefined}
                  >
                    <TableCell className="max-w-48 font-medium">
                      {header
                        ? rows[0][i] ||
                          t("customerImport.columnNumber", { number: i + 1 })
                        : t("customerImport.columnNumber", { number: i + 1 })}
                    </TableCell>
                    <TableCell className="min-w-48">
                      <Select
                        value={field}
                        disabled={locked}
                        onValueChange={(value) =>
                          setMapping((current) =>
                            current.map((mappedField, index) =>
                              index === i ? (value as Field) : mappedField,
                            ),
                          )
                        }
                      >
                        <SelectTrigger
                          size="sm"
                          aria-label={t("customerImport.mapColumn", {
                            number: i + 1,
                          })}
                          className={
                            duplicated ? "border-destructive" : undefined
                          }
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {fields.map((option) => (
                            <SelectItem key={option} value={option}>
                              {fieldLabels[option]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-2">
                        {data.slice(0, 3).map((row, sampleIndex) => (
                          <SampleValue
                            key={sampleIndex}
                            value={row[i]}
                            field={field}
                            dateOrder={dateOrder}
                            invalidDate={t("customerImport.invalidDate")}
                          />
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
        <CardFooter className="flex flex-col items-stretch gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {missingRequired
              ? t("customerImport.missingRequired")
              : t("customerImport.rowInfo", { count: data.length })}
          </p>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <Button
              variant="outline"
              disabled={checkingDuplicates}
              onClick={startOver}
            >
              {t("customerImport.startOver")}
            </Button>
            <Button disabled={!canContinue} onClick={openPreview}>
              {checkingDuplicates && <Spinner />}
              {checkingDuplicates
                ? t("customerImport.checkingDuplicates")
                : t("customerImport.preview")}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
