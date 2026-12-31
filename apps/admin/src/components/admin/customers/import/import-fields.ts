export type Field =
  | "id"
  | "name"
  | "firstName"
  | "lastName"
  | "email"
  | "phone"
  | "dateOfBirth"
  | "note"
  | "ignore";

import { parseCustomerBirthDate } from "./import-date";

export function guessField(header: string): Field {
  const key = header
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const aliases: Record<string, Field> = {
    id: "id",
    customerid: "id",
    clientid: "id",
    externalid: "id",
    name: "name",
    fullname: "name",
    customername: "name",
    firstname: "firstName",
    prenom: "firstName",
    givenname: "firstName",
    lastname: "lastName",
    nom: "lastName",
    surname: "lastName",
    familyname: "lastName",
    email: "email",
    emailaddress: "email",
    phone: "phone",
    phonenumber: "phone",
    mobile: "phone",
    mobilephone: "phone",
    mobilenumber: "phone",
    telephone: "phone",
    dob: "dateOfBirth",
    dateofbirth: "dateOfBirth",
    datedenaissance: "dateOfBirth",
    birthday: "dateOfBirth",
    note: "note",
    notes: "note",
    clientnotes: "note",
  };

  return aliases[key] || "ignore";
}

export function getImportedName(values: Partial<Record<Field, string>>) {
  return (
    values.name?.trim() ||
    [values.firstName, values.lastName]
      .map((value) => value?.trim())
      .filter(Boolean)
      .join(" ")
  );
}

/** Prefer keeping the first row as data unless it clearly resembles column names. */
export function detectCustomerImportHeader(rows: string[][]): boolean {
  const first = rows[0] || [];
  const labels = first.map(guessField).filter((field) => field !== "ignore");
  return new Set(labels).size >= 2;
}

/** Suggest only columns that have consistent, recognizable sample values. */
export function suggestCustomerImportMapping(
  rows: string[][],
  header: boolean,
): Field[] {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (header) {
    return Array.from({ length: width }, (_, index) =>
      guessField(rows[0]?.[index] || ""),
    );
  }

  const sample = rows.slice(0, 50);
  const values = Array.from({ length: width }, (_, index) =>
    sample.map((row) => (row[index] || "").trim()).filter(Boolean),
  );

  const matches = (items: string[], test: (value: string) => boolean) =>
    items.length > 0 && items.filter(test).length / items.length >= 0.8;

  const looksLikeDate = (value: string) =>
    /^(?:\d{4}[\/.-]\d{1,2}[\/.-]\d{1,2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4})$/.test(
      value,
    );

  const candidates: {
    email: number[];
    phone: number[];
    dateOfBirth: number[];
  } = { email: [], phone: [], dateOfBirth: [] };

  values.forEach((items, index) => {
    if (matches(items, (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      candidates.email.push(index);
    } else if (
      matches(items, (value) => {
        if (!looksLikeDate(value)) return false;

        return !!(
          parseCustomerBirthDate(value, "dmy") ||
          parseCustomerBirthDate(value, "mdy") ||
          parseCustomerBirthDate(value, "ymd")
        );
      })
    ) {
      candidates.dateOfBirth.push(index);
    } else if (
      matches(items, (value) => {
        const digits = value.replace(/\D/g, "");
        return (
          !looksLikeDate(value) &&
          /^[+()\d\s.\-/]+$/.test(value) &&
          digits.length >= 7 &&
          digits.length <= 15
        );
      })
    ) {
      candidates.phone.push(index);
    }
  });

  const mapping: Field[] = Array(width).fill("ignore");
  for (const field of ["email", "phone", "dateOfBirth"] as const) {
    if (candidates[field].length === 1) mapping[candidates[field][0]] = field;
  }

  const firstStructured = mapping.findIndex((field) => field !== "ignore");
  if (firstStructured > 0) {
    const nameColumns = values
      .slice(0, firstStructured)
      .map((items, index) =>
        matches(items, (value) =>
          /^[\p{L}\p{M}][\p{L}\p{M}'’ .-]{0,79}$/u.test(value),
        )
          ? index
          : -1,
      )
      .filter((index) => index >= 0);

    if (nameColumns.length === 1) {
      mapping[nameColumns[0]] = "name";
    } else if (
      nameColumns.length === 2 &&
      nameColumns.every((index) =>
        values[index].every((value) => !/\s/.test(value)),
      )
    ) {
      mapping[nameColumns[0]] = "firstName";
      mapping[nameColumns[1]] = "lastName";
    }
  }

  return mapping;
}
