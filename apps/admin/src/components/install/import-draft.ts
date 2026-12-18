import type { InstallImportBackup, PersistedState } from "./types";

export function getImportBackup(state: PersistedState): InstallImportBackup {
  return (
    state.importBackup ?? {
      businessName: state.businessName,
      businessAbout: state.businessAbout,
      slug: state.slug,
      address: state.address,
      installLogo: state.installLogo ?? null,
      industry: state.industry,
      businessCategory: state.businessCategory,
      country: state.country,
      currency: state.currency,
      installSchedule: state.installSchedule,
      installServices: state.installServices,
      importWorkspacePending: state.importWorkspacePending,
      importServicesPending: state.importServicesPending,
      importSchedulePending: state.importSchedulePending,
    }
  );
}

export function discardInstallImport(state: PersistedState): PersistedState {
  return state.importBackup
    ? {
        ...state,
        ...state.importBackup,
        importBackup: undefined,
        importSummary: undefined,
      }
    : state;
}
