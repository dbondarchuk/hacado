type LabelTranslator = {
  (key: string): string;
  has: (key: string) => boolean;
};

/** Resolve mixed-namespace labels with an unscoped translator. */
export function resolveI18nLabel(
  translate: LabelTranslator,
  input: { label: string; labelKey?: string },
  fallbackNamespace?: string,
): string {
  if (!input.labelKey) return input.label;

  const keys = [input.labelKey];
  if (fallbackNamespace) keys.push(`${fallbackNamespace}.${input.labelKey}`);

  for (const key of keys) {
    if (translate.has(key)) return translate(key);
  }

  return input.label;
}
