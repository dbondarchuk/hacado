import type {
  AvoContext,
  AvoContextAttachment,
  AvoProposal,
} from "@hacado/ai-avo/contracts";
import type { AskUserRequest } from "@hacado/types/ai";

export const AVO_OPEN_EVENT = "hacado:avo-open" as const;
export const AVO_REGISTER_SURFACE_EVENT =
  "hacado:avo-register-surface" as const;

export const AVO_UNREGISTER_SURFACE_EVENT =
  "hacado:avo-unregister-surface" as const;

export const AVO_FORM_FILL_EVENT = "hacado:avo-form-fill" as const;

export type OpenAvoDetail = {
  context?: AvoContext;
  prompt?: string;
  actionId?: string;
  /** When true with a prompt, Avo opens and sends immediately. */
  autoSubmit?: boolean;
  /** Pre-attach context when opening (e.g. selected builder block). */
  attachment?: AvoContextAttachment | null;
};

export type AvoSurfaceBridgeTurnInput = {
  requestId?: string;
  message: string;
  actionId?: string;
  attachment?: AvoContextAttachment | null;
  signal?: AbortSignal;
  onProgress?: (label: string) => void;
  onTextDelta?: (text: string) => void;
  onMedia?: (media: {
    storageKey: string;
    url: string;
    labelKey: string;
    viewport?: string;
  }) => void;
};

export type AvoSurfaceBridgeTurnResult =
  | {
      status: "completed";
      text: string;
      applied?: boolean;
      proposals?: AvoProposal[];
    }
  | {
      status: "waiting_for_user";
      text?: string;
      askUser: AskUserRequest;
      proposals?: AvoProposal[];
    }
  | { status: "error"; message: string };

export type AvoSurfaceBridgeRegistration = {
  surface: string;
  /** Static snapshot; prefer getContext when the surface can update live. */
  context: AvoContext;
  getContext?: () => AvoContext;
  /** What the user can attach right now, if anything. */
  getAttachable?: () => AvoContextAttachment | null;
  /** Surface-local chat turn that can mutate the live canvas/form. */
  runTurn?: (
    input: AvoSurfaceBridgeTurnInput,
  ) => Promise<AvoSurfaceBridgeTurnResult>;
};

export type AvoFormFillDetail = {
  proposal: AvoProposal;
  surface: string;
};

function dispatchWindowEvent<T>(type: string, detail: T) {
  if (typeof window === "undefined") return;

  window.dispatchEvent(new CustomEvent(type, { detail }));
}

export function requestOpenAvo(detail: OpenAvoDetail) {
  dispatchWindowEvent(AVO_OPEN_EVENT, detail);
}

export function subscribeOpenAvo(
  handler: (detail: OpenAvoDetail) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;

  const listener = (event: Event) => {
    handler((event as CustomEvent<OpenAvoDetail>).detail);
  };

  window.addEventListener(AVO_OPEN_EVENT, listener);

  return () => window.removeEventListener(AVO_OPEN_EVENT, listener);
}

export function requestRegisterAvoSurface(
  registration: AvoSurfaceBridgeRegistration,
) {
  dispatchWindowEvent(AVO_REGISTER_SURFACE_EVENT, registration);
}

export function requestUnregisterAvoSurface(surface: string) {
  dispatchWindowEvent(AVO_UNREGISTER_SURFACE_EVENT, { surface });
}

export type AvoSurfaceBridgeHandlers = {
  onRegister: (registration: AvoSurfaceBridgeRegistration) => void;
  onUnregister: (surface: string) => void;
};

export function subscribeAvoSurfaceBridge(
  handlers: AvoSurfaceBridgeHandlers,
): () => void {
  if (typeof window === "undefined") return () => undefined;

  const onRegister = (event: Event) => {
    handlers.onRegister(
      (event as CustomEvent<AvoSurfaceBridgeRegistration>).detail,
    );
  };

  const onUnregister = (event: Event) => {
    handlers.onUnregister(
      (event as CustomEvent<{ surface: string }>).detail.surface,
    );
  };

  window.addEventListener(AVO_REGISTER_SURFACE_EVENT, onRegister);
  window.addEventListener(AVO_UNREGISTER_SURFACE_EVENT, onUnregister);

  return () => {
    window.removeEventListener(AVO_REGISTER_SURFACE_EVENT, onRegister);
    window.removeEventListener(AVO_UNREGISTER_SURFACE_EVENT, onUnregister);
  };
}

export function dispatchAvoFormFill(detail: AvoFormFillDetail) {
  dispatchWindowEvent(AVO_FORM_FILL_EVENT, detail);
}

export function subscribeAvoFormFill(
  handler: (detail: AvoFormFillDetail) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;

  const listener = (event: Event) => {
    handler((event as CustomEvent<AvoFormFillDetail>).detail);
  };

  window.addEventListener(AVO_FORM_FILL_EVENT, listener);

  return () => window.removeEventListener(AVO_FORM_FILL_EVENT, listener);
}
