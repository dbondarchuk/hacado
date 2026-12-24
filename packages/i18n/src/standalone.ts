import {
  localeNamespaceLoaders,
  resolveMessageLocale,
} from "./locales/locale-namespace-loaders.generated";

/** Load generic Avo notification text without a Next.js request context. */
export async function getAvoTaskNotificationText(locale: string) {
  const resolved = resolveMessageLocale(locale);
  const { namespaceLoaders } = await localeNamespaceLoaders[resolved]();
  const messages = (await namespaceLoaders.admin()).default;
  const avo = messages.avo;
  if (
    !avo ||
    typeof avo !== "object" ||
    Array.isArray(avo) ||
    typeof avo.taskReady !== "string" ||
    typeof avo.taskReadyDescription !== "string"
  ) {
    throw new Error("Avo notification translations unavailable");
  }

  return { title: avo.taskReady, body: avo.taskReadyDescription };
}
