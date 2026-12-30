import type { EventSource } from "../events/envelope";
import type { RequiredPermission } from "../users/permissions";
import type { SessionUser } from "../users/session-user";
import type { ConnectedAppData } from "./connected-app.data";
import type {
  ApiRequest,
  ProcessCriticalGrantRequirement,
} from "./connected-app.service";

/**
 * Implemented by connected apps that apply Avo proposals.
 * Core apply passes `{ action, payload }`; the app runs the matching operation.
 */
export interface IAvoActionProvider {
  getRequiredPermissionForAvoAction(
    appData: ConnectedAppData,
    action: string,
    payload: Record<string, unknown>,
  ): RequiredPermission | Promise<RequiredPermission>;
  getRequiredCriticalGrantForAvoAction?(
    appData: ConnectedAppData,
    action: string,
    payload: Record<string, unknown>,
  ):
    | ProcessCriticalGrantRequirement
    | null
    | Promise<ProcessCriticalGrantRequirement | null>;
  processAvoAction(
    appData: ConnectedAppData,
    action: string,
    payload: Record<string, unknown>,
    user: SessionUser,
    source?: EventSource,
    request?: ApiRequest,
  ): Promise<unknown>;
}
