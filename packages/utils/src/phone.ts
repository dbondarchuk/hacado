import { Appointment, FieldType, ServiceField } from "@hacado/types/booking";
import countries from "countries-phone-masks";
import {
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js";

export const getPhoneField = (
  appointment: Appointment,
  serviceFields: ServiceField[],
): string | undefined => {
  const phoneFields =
    serviceFields
      ?.filter((x) => (x.type as FieldType) === "phone")
      .map((x) => x.name) || [];

  const fields = new Set(
    ["phone", ...(phoneFields || [])].map((x) => x.toLowerCase()),
  );

  const [_, phone] =
    Object.entries(appointment.fields as Record<string, string>).find(
      ([field]) => fields.has(field.toLowerCase()),
    ) || [];

  if (!phone) {
    return;
  }

  return phone;
};

export const phoneDigits = (phone: string) => phone.replace(/\D/g, "");

export const phonesEqual = (left: string, right: string) => {
  const a = phoneDigits(left);
  const b = phoneDigits(right);
  return Boolean(a && b && a === b);
};

export const phoneDigitsRegex = (phone: string) => {
  const digits = phoneDigits(phone);
  if (!digits) return null;

  return new RegExp(`^\\D*${digits.split("").join("\\D*")}\\D*$`);
};

export const phoneSearchRegex = (search: string) => {
  if (/[a-zA-Z]/.test(search)) {
    return null;
  }

  const digits = phoneDigits(search);
  if (digits.length < 3) {
    return null;
  }

  return new RegExp(digits.split("").join("\\D*"));
};

export const normalizeToE164 = (
  phone: string,
  defaultCountry: CountryCode = "US",
): string | null => parseStoredPhone(phone, defaultCountry)?.number ?? null;

export const formatStoredPhone = (
  phone: string,
  defaultCountry: CountryCode = "US",
): string | null => {
  const parsed = parseStoredPhone(phone, defaultCountry);
  if (!parsed) return null;

  const iso = parsed.country || defaultCountry;
  const country = countries.find((item) => item.iso === iso);
  const rawMask = country?.mask as string | string[] | undefined;
  const mask = Array.isArray(rawMask) ? rawMask[0] : rawMask;
  if (!country || !mask) {
    return parsed.formatInternational();
  }

  const national = parsed.nationalNumber;
  let index = 0;
  let body = "";

  for (const char of mask) {
    if (char !== "#") {
      body += char;
      continue;
    }

    if (index >= national.length) {
      return parsed.formatInternational();
    }

    body += national[index++];
  }

  if (index !== national.length) {
    return parsed.formatInternational();
  }

  return `${country.code} ${body}`;
};

export const getPhoneCountry = (phone: string): string | undefined => {
  const parsed = parsePhoneNumberFromString(phone);
  return parsed?.country;
};

function parseStoredPhone(phone: string, defaultCountry: CountryCode = "US") {
  const trimmed = phone?.trim();
  if (!trimmed || trimmed.includes("_")) {
    return null;
  }

  const parsed = parsePhoneNumberFromString(trimmed, defaultCountry);
  if (!parsed?.isValid()) {
    return null;
  }

  return parsed;
}
