/** Extract customer-facing email strings without treating styling as copy. */
export function insightEmailCopy(value: unknown): string {
  const strings: string[] = [];
  const visit = (item: unknown): void => {
    if (typeof item === "string") {
      strings.push(item);
      return;
    }

    if (Array.isArray(item)) {
      item.forEach(visit);
      return;
    }

    if (!item || typeof item !== "object") return;

    for (const [key, child] of Object.entries(item)) {
      if (["style", "id", "type", "condition"].includes(key)) continue;

      visit(child);
    }
  };

  visit(value);
  return strings.join("\n");
}

export function containsLiteralTemplateValue(copy: string, value: string) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![0-9.])${escaped}`).test(copy);
}
