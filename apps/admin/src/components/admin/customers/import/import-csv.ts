import Papa from "papaparse";

export function parseCustomerImportCsv(
  text: string,
): { rows: string[][] } | { error: "csv" | "empty" | "columns" } {
  if (text.includes("\0") || text.includes("\ufffd")) return { error: "csv" };

  const parsed = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
  if (parsed.errors.some((issue) => issue.type !== "Delimiter")) {
    return { error: "csv" };
  }

  if (!parsed.data.length) return { error: "empty" };
  if (parsed.data.reduce((max, row) => Math.max(max, row.length), 0) < 2) {
    return { error: "columns" };
  }

  return { rows: parsed.data.map((row) => row.map((value) => value.trim())) };
}
