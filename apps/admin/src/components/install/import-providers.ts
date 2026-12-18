import { booksyProvider } from "./providers/booksy";
import { freshaProvider } from "./providers/fresha";
import { glossgeniusProvider } from "./providers/glossgenius";
import { setmoreProvider } from "./providers/setmore";
import type {
  BusinessImportProvider,
  ImportProviderId,
} from "./providers/types";

export type ImportProvider = ImportProviderId;
const providers: Record<ImportProviderId, BusinessImportProvider> = {
  booksy: booksyProvider,
  fresha: freshaProvider,
  glossgenius: glossgeniusProvider,
  setmore: setmoreProvider,
};

export function getImportProvider(
  id: string,
): BusinessImportProvider | undefined {
  return Object.hasOwn(providers, id)
    ? providers[id as ImportProviderId]
    : undefined;
}
