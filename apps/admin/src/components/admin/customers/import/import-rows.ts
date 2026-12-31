import { customerSchema } from "@hacado/types/customers";
import { formatStoredPhone } from "@hacado/utils/phone";
import type { CountryCode } from "libphonenumber-js";
import { parseCustomerBirthDate, type DateOrder } from "./import-date";
import { getImportedName, type Field } from "./import-fields";

export type ImportRowError =
  | { type: "name" }
  | { type: "phone" }
  | { type: "date" }
  | { type: "fields"; fields: string[] };

export type MappedImportRow = {
  rowNumber: number;
  sourceId?: string;
  name: string;
  email: string;
  phone: string;
  dateOfBirth: string | null;
  note: string;
  errors: ImportRowError[];
};

export type ImportDuplicate = { id: string; name: string };

export type ImportPreviewStatus =
  | { kind: "ready" }
  | { kind: "invalid"; errors: ImportRowError[] }
  | { kind: "duplicate"; customer: ImportDuplicate }
  | { kind: "duplicateFile"; rowNumber: number };

export type ImportPreviewRow = MappedImportRow & {
  status: ImportPreviewStatus;
};

export function rowValues(
  row: string[],
  mapping: Field[],
): Partial<Record<Field, string>> {
  const values: Partial<Record<Field, string>> = {};
  mapping.forEach((field, index) => {
    if (field !== "ignore") values[field] = (row[index] || "").trim();
  });

  return values;
}

export function mapCustomerImportRow(
  row: string[],
  mapping: Field[],
  rowNumber: number,
  country: string,
  dateOrder: DateOrder,
): MappedImportRow {
  const values = rowValues(row, mapping);
  const errors: ImportRowError[] = [];
  const sourceId = values.id || undefined;
  const name = getImportedName(values);
  const email = (values.email || "").toLowerCase();
  const rawPhone = values.phone || "";
  const phone = rawPhone
    ? formatStoredPhone(rawPhone, country.toUpperCase() as CountryCode) || ""
    : "";

  if (rawPhone && !phone) {
    errors.push({ type: "phone" });
  }

  const date = values.dateOfBirth
    ? parseCustomerBirthDate(values.dateOfBirth, dateOrder)
    : null;

  if (values.dateOfBirth && !date) {
    errors.push({ type: "date" });
  }

  const input = customerSchema.safeParse({
    name,
    email,
    phone,
    dateOfBirth: date || null,
    note: values.note || null,
    knownNames: [],
    knownEmails: [],
    knownPhones: [],
    requireDeposit: "inherit",
  });

  if (!input.success) {
    const paths = [
      ...new Set(
        input.error.issues.map((issue) => String(issue.path[0] || "")),
      ),
    ].filter(Boolean);

    if (paths.includes("name")) {
      errors.push({ type: "name" });
    }

    if (paths.includes("email")) {
      errors.push({ type: "fields", fields: ["email"] });
    }

    if (
      paths.includes("phone") &&
      !errors.some((error) => error.type === "phone")
    ) {
      errors.push({ type: "fields", fields: ["phone"] });
    }

    const fields = paths.filter(
      (path) => path !== "name" && path !== "email" && path !== "phone",
    );

    if (fields.length) {
      errors.push({ type: "fields", fields });
    }
  }

  return {
    rowNumber,
    sourceId,
    name,
    email,
    phone,
    dateOfBirth: date,
    note: values.note || "",
    errors: uniqueErrors(errors),
  };
}

export function mapCustomerImportRows(
  data: string[][],
  mapping: Field[],
  header: boolean,
  country: string,
  dateOrder: DateOrder,
): MappedImportRow[] {
  return data.map((row, index) =>
    mapCustomerImportRow(
      row,
      mapping,
      index + (header ? 2 : 1),
      country,
      dateOrder,
    ),
  );
}

export function toPreviewRows(
  rows: MappedImportRow[],
  existing: ReadonlyMap<number, ImportDuplicate>,
): ImportPreviewRow[] {
  const claimed = new Map<string, number>();
  const preview: ImportPreviewRow[] = [];

  for (const row of rows) {
    if (row.errors.length) {
      preview.push({ ...row, status: { kind: "invalid", errors: row.errors } });
      continue;
    }

    const match = existing.get(row.rowNumber);
    if (match) {
      preview.push({
        ...row,
        status: { kind: "duplicate", customer: match },
      });

      continue;
    }

    const keys = identityKeys(row);
    const earlier = keys
      .map((key) => claimed.get(key))
      .find((rowNumber) => rowNumber != null);

    if (earlier != null) {
      preview.push({
        ...row,
        status: { kind: "duplicateFile", rowNumber: earlier },
      });

      continue;
    }

    for (const key of keys) {
      if (!claimed.has(key)) claimed.set(key, row.rowNumber);
    }

    preview.push({ ...row, status: { kind: "ready" } });
  }

  return preview;
}

export function importPayload(row: MappedImportRow) {
  return {
    name: row.name,
    email: row.email,
    phone: row.phone,
    dateOfBirth: row.dateOfBirth,
    note: row.note || null,
    knownNames: [],
    knownEmails: [],
    knownPhones: [],
    requireDeposit: "inherit" as const,
  };
}

function identityKeys(row: MappedImportRow) {
  const keys: string[] = [];
  if (row.email) keys.push(`email:${row.email}`);
  if (row.phone) keys.push(`phone:${row.phone.replace(/\D/g, "")}`);
  if (row.sourceId) keys.push(`id:${row.sourceId}`);
  return keys;
}

function uniqueErrors(errors: ImportRowError[]) {
  const seen = new Set<string>();
  return errors.filter((error) => {
    const key =
      error.type === "fields" ? `fields:${error.fields.join(",")}` : error.type;

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}
