"use client";

import { useI18n } from "@hacado/i18n/client";
import type {
  CriticalAction,
  ElevatedScope,
  SensitiveLevel,
  SensitiveVerifyMethod,
} from "@hacado/types/auth/sensitive-action";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@hacado/ui/alert-dialog";
import { Button } from "@hacado/ui/button";
import { Input } from "@hacado/ui/input";
import { Label } from "@hacado/ui/label";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type SensitiveActionRequest = {
  level: SensitiveLevel;
  scope?: ElevatedScope;
  action?: CriticalAction;
  resourceId?: string;
};

export type RequireSensitiveAction = (
  request: SensitiveActionRequest,
  onConfirmed: () => void | Promise<void>,
) => void;

type SensitiveActionContextValue = {
  requireSensitiveAction: RequireSensitiveAction;
};

const SensitiveActionContext =
  createContext<SensitiveActionContextValue | null>(null);

type SensitiveActionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: SensitiveActionRequest | null;
  onConfirmed: () => void | Promise<void>;
};

function SensitiveActionDialog({
  open,
  onOpenChange,
  request,
  onConfirmed,
}: SensitiveActionDialogProps) {
  const t = useI18n("admin");
  const tRef = useRef(t);
  tRef.current = t;

  const [method, setMethod] = useState<SensitiveVerifyMethod | null>(null);
  const [maskedEmail, setMaskedEmail] = useState<string | undefined>();
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMethod, setLoadingMethod] = useState(false);

  const reset = useCallback(() => {
    setPassword("");
    setOtp("");
    setOtpSent(false);
    setMethod(null);
    setMaskedEmail(undefined);
  }, []);

  useEffect(() => {
    if (!open || !request) {
      reset();
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoadingMethod(true);
      try {
        const response = await fetch("/api/auth/sensitive-action/method", {
          cache: "no-store",
        });

        const data = await response.json();

        if (cancelled) return;

        if (!response.ok || !data.success) {
          toast.error(tRef.current("auth.sensitiveAction.toasts.loadFailed"));
          onOpenChange(false);
          return;
        }

        setMethod(data.method);
        setMaskedEmail(data.email);
      } catch {
        if (!cancelled) {
          toast.error(tRef.current("auth.sensitiveAction.toasts.loadFailed"));
          onOpenChange(false);
        }
      } finally {
        if (!cancelled) setLoadingMethod(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [open, request, onOpenChange, reset]);

  const sendOtp = async () => {
    if (!request) return;

    setLoading(true);
    try {
      const response = await fetch("/api/auth/sensitive-action/otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        toast.error(
          data.code === "otp_cooldown"
            ? t("auth.sensitiveAction.toasts.otpCooldown")
            : t("auth.sensitiveAction.toasts.otpSendFailed"),
        );

        return;
      }

      setOtpSent(true);
      toast.success(t("auth.sensitiveAction.toasts.otpSent"));
    } finally {
      setLoading(false);
    }
  };

  const confirm = async () => {
    if (!request || !method) return;

    setLoading(true);
    try {
      const response = await fetch("/api/auth/sensitive-action/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...request,
          password: method === "password" ? password : undefined,
          otp: method === "email_otp" ? otp : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        toast.error(
          data.code === "invalid_otp" || data.error === "invalid_password"
            ? t("auth.sensitiveAction.toasts.invalidCredentials")
            : t("auth.sensitiveAction.toasts.confirmFailed"),
        );

        return;
      }

      onOpenChange(false);
      await onConfirmed();
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!loading) onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("auth.sensitiveAction.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("auth.sensitiveAction.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {loadingMethod || !method ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : method === "password" ? (
          <form
            className="space-y-2"
            autoComplete="on"
            onSubmit={(event) => {
              event.preventDefault();
              if (password.length > 0) void confirm();
            }}
          >
            <Label htmlFor="sensitive-password">
              {t("auth.sensitiveAction.passwordLabel")}
            </Label>
            {/*
              Chrome Password Manager pairs current-password with a page text
              field (e.g. installed-apps search). Scope autofill to this form +
              a username decoy so background inputs are not rewritten (which
              remounts app rows and drops update/disconnect dialogs).
            */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              value=""
              readOnly
              tabIndex={-1}
              aria-hidden="true"
              className="pointer-events-none absolute h-0 w-0 opacity-0"
            />
            <Input
              id="sensitive-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={loading}
            />
          </form>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t("auth.sensitiveAction.otpHint", {
                email: maskedEmail || "",
              })}
            </p>
            {otpSent ? (
              <div className="space-y-2">
                <Label htmlFor="sensitive-otp">
                  {t("auth.sensitiveAction.otpLabel")}
                </Label>
                <Input
                  id="sensitive-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value)}
                  disabled={loading}
                  maxLength={6}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && otp.length >= 6) {
                      event.preventDefault();
                      void confirm();
                    }
                  }}
                />
              </div>
            ) : null}
          </div>
        )}

        <AlertDialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            {t("auth.sensitiveAction.cancel")}
          </Button>
          {method === "email_otp" && !otpSent ? (
            <Button
              type="button"
              disabled={loading}
              onClick={() => void sendOtp()}
            >
              {loading ? <Spinner /> : t("auth.sensitiveAction.sendCode")}
            </Button>
          ) : (
            <Button
              type="button"
              disabled={
                loading ||
                !method ||
                (method === "password" ? password.length < 1 : otp.length < 6)
              }
              onClick={() => void confirm()}
            >
              {loading ? <Spinner /> : t("auth.sensitiveAction.confirm")}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function SensitiveActionProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<SensitiveActionRequest | null>(null);
  const pendingRef = useRef<(() => void | Promise<void>) | null>(null);

  const requireSensitiveAction = useCallback<RequireSensitiveAction>(
    (nextRequest, onConfirmed) => {
      pendingRef.current = onConfirmed;
      setRequest(nextRequest);
      setOpen(true);
    },
    [],
  );

  const value = useMemo(
    () => ({ requireSensitiveAction }),
    [requireSensitiveAction],
  );

  return (
    <SensitiveActionContext.Provider value={value}>
      {children}
      <SensitiveActionDialog
        open={open}
        onOpenChange={setOpen}
        request={request}
        onConfirmed={async () => {
          const fn = pendingRef.current;
          pendingRef.current = null;
          await fn?.();
        }}
      />
    </SensitiveActionContext.Provider>
  );
}

/** Stable `requireSensitiveAction(request, onConfirmed)` from the global provider. */
export function useSensitiveAction(): SensitiveActionContextValue {
  const ctx = useContext(SensitiveActionContext);

  if (!ctx) {
    throw new Error(
      "useSensitiveAction must be used within SensitiveActionProvider",
    );
  }

  return ctx;
}

/** @deprecated Use `useSensitiveAction` — dialog is owned by SensitiveActionProvider. */
export function useSensitiveActionGate(): SensitiveActionContextValue {
  return useSensitiveAction();
}
