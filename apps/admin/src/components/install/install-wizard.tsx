"use client";

import { authClient } from "@/app/auth-client";
import { checkOrganizationSlug } from "@/components/admin/auth/actions";
import {
  STORAGE_KEY,
  readPreferredWebsitePack,
} from "@/components/install/constants";
import {
  InstallWizardProvider,
  type SlugCheckState,
} from "@/components/install/install-wizard-context";
import { getOrganizationSlugIssue } from "@/components/install/organization-slug";
import {
  applyInstallCalendarSnapshot,
  sanitizePersisted,
} from "@/components/install/persisted-state";
import { StepBusiness } from "@/components/install/steps/step-business";
import { StepFinish } from "@/components/install/steps/step-finish";
import { StepImport } from "@/components/install/steps/step-import";
import { StepInstallHeader } from "@/components/install/steps/step-install-header";
import { StepIntegrations } from "@/components/install/steps/step-integrations";
import { StepPayments } from "@/components/install/steps/step-payments";
import { StepSchedule } from "@/components/install/steps/step-schedule";
import { StepService } from "@/components/install/steps/step-service";
import { StepVerify } from "@/components/install/steps/step-verify";
import { StepWebsiteTemplate } from "@/components/install/steps/step-website-template";
// StepPersonalization kept in codebase but skipped from the install flow.
import type {
  InstallPreferencesServerState,
  InstallServiceServerSnapshot,
  InstallWorkspaceServerState,
  PersistedState,
  WizardStep,
} from "@/components/install/types";
import { WEBSITE_PACK_IDS } from "@hacado/page-builder/templates";
import type { ConnectedApp } from "@hacado/types/apps";
import type { Schedule } from "@hacado/types/configuration/schedule";
import { Spinner } from "@hacado/ui/spinner";
import { useCallback, useEffect, useRef, useState } from "react";

function isRememberedWebsitePack(value: string | null): value is string {
  return Boolean(value && (WEBSITE_PACK_IDS as string[]).includes(value));
}

export function InstallWizard({
  email,
  emailVerified: initialVerified,
  publicDomain,
  workspaceFromServer,
  servicesFromServer,
  calendarAppsFromServer,
  paymentAppsFromServer,
  preferencesFromServer,
  scheduleFromServer,
}: {
  email: string;
  emailVerified: boolean;
  publicDomain: string;
  workspaceFromServer: InstallWorkspaceServerState | null;
  servicesFromServer: InstallServiceServerSnapshot[];
  calendarAppsFromServer: ConnectedApp[];
  paymentAppsFromServer: ConnectedApp[];
  preferencesFromServer: InstallPreferencesServerState | null;
  scheduleFromServer: Schedule | null;
}) {
  const { data: session, refetch } = authClient.useSession();
  const topRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  const [hydrated, setHydrated] = useState(false);
  const [step, setStep] = useState<WizardStep>("verify");
  const [p, setP] = useState<PersistedState>(() =>
    sanitizePersisted(
      undefined,
      workspaceFromServer,
      servicesFromServer,
      calendarAppsFromServer,
      preferencesFromServer,
      scheduleFromServer,
    ),
  );

  const [verified, setVerified] = useState(initialVerified);
  const [slugCheck, setSlugCheck] = useState<SlugCheckState>("idle");
  const slugTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const organizationId = (
    session?.user as { organizationId?: string } | undefined
  )?.organizationId;

  useEffect(() => {
    setVerified(
      Boolean(
        (session?.user as { emailVerified?: boolean } | undefined)
          ?.emailVerified,
      ),
    );
  }, [session]);

  useEffect(() => {
    if (verified) return;

    const iv = setInterval(() => {
      void refetch();
    }, 4000);

    return () => clearInterval(iv);
  }, [refetch, verified]);

  useEffect(() => {
    if (initialized.current) return;

    initialized.current = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const preferredPack = readPreferredWebsitePack();
      const rememberedPack = isRememberedWebsitePack(preferredPack)
        ? preferredPack
        : null;

      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState> & {
          step?: WizardStep;
        };

        const { step: parsedStep, ...rest } = parsed;
        const sanitized = sanitizePersisted(
          rest,
          workspaceFromServer,
          servicesFromServer,
          calendarAppsFromServer,
          preferencesFromServer,
          scheduleFromServer,
        );

        if (rememberedPack) {
          sanitized.websitePackId = rememberedPack;
          sanitized.catalogPreferredPackId = rememberedPack;
        }

        setP(sanitized);
        if (initialVerified) {
          if (parsedStep !== undefined && parsedStep !== "verify") {
            if (typeof parsedStep === "number") {
              let s = parsedStep;
              if (s > 8) s = 8;
              if (s === 2) s = 3;
              setStep(s >= 1 && s <= 8 ? s : 1);
            } else {
              setStep(parsedStep);
            }
          } else {
            setStep("import");
          }
        } else {
          setStep("verify");
        }
      } else if (initialVerified) {
        const sanitized = sanitizePersisted(
          rememberedPack
            ? {
                websitePackId: rememberedPack,
                catalogPreferredPackId: rememberedPack,
              }
            : undefined,
          workspaceFromServer,
          servicesFromServer,
          calendarAppsFromServer,
          preferencesFromServer,
          scheduleFromServer,
        );

        setP(sanitized);
        setStep("import");
      } else {
        setStep("verify");
      }
    } catch {
      setStep(initialVerified ? "import" : "verify");
    }

    setHydrated(true);
  }, [
    initialVerified,
    workspaceFromServer,
    servicesFromServer,
    calendarAppsFromServer,
    preferencesFromServer,
    scheduleFromServer,
  ]);

  useEffect(() => {
    if (!hydrated) return;

    setP((prev) => {
      const next = { ...prev };
      applyInstallCalendarSnapshot(next, calendarAppsFromServer);
      return next;
    });
  }, [hydrated, calendarAppsFromServer]);

  useEffect(() => {
    if (!hydrated) return;
    if (!verified || step === "verify") return;

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...p, step }));
  }, [p, step, hydrated, verified]);

  useEffect(() => {
    if (!verified || step !== "verify") return;

    const raw = localStorage.getItem(STORAGE_KEY);
    let next: WizardStep = "import";
    try {
      if (raw) {
        const parsed = JSON.parse(raw) as { step?: WizardStep };
        if (parsed.step === "import") next = "import";
        if (typeof parsed.step === "number") {
          let s = parsed.step;
          if (s > 8) s = 8;
          if (s === 2) s = 3;
          if (s >= 1 && s <= 8) next = s;
        }
      }
    } catch {
      /* ignore */
    }

    setStep(next);
    setP((prev) => ({ ...prev, step: next }));
  }, [verified, step]);

  const scheduleSlugCheck = useCallback(
    (slug: string) => {
      if (slugTimer.current) clearTimeout(slugTimer.current);
      if (getOrganizationSlugIssue(slug)) {
        setSlugCheck("idle");
        return;
      }

      setSlugCheck("checking");
      slugTimer.current = setTimeout(async () => {
        const ok = await checkOrganizationSlug(slug, organizationId);
        setSlugCheck(ok ? "available" : "taken");
      }, 400);
    },
    [organizationId],
  );

  useEffect(() => {
    if (!hydrated || !verified || !p.slug) return;

    scheduleSlugCheck(p.slug);
  }, [hydrated, verified, organizationId, p.slug, scheduleSlugCheck]);

  useEffect(() => {
    if (!hydrated) return;

    topRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [hydrated, step]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Spinner className="h-10 w-10 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!verified) {
    return <StepVerify email={email} />;
  }

  return (
    <InstallWizardProvider
      value={{
        email,
        publicDomain,
        initialVerified,
        hydrated,
        verified,
        session: session ?? null,
        refetch,
        step,
        setStep,
        p,
        setP,
        slugCheck,
        setSlugCheck,
        scheduleSlugCheck,
        organizationId,
        calendarApps: calendarAppsFromServer,
        paymentApps: paymentAppsFromServer,
        preferencesFromServer,
      }}
    >
      <div ref={topRef} />
      <div className="flex min-h-screen flex-col bg-muted/30">
        <StepInstallHeader
          stepNum={step === "import" ? 0 : typeof step === "number" ? step : 1}
        />
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 md:px-8">
          {step === "import" ? <StepImport /> : null}
          {step === 1 ? <StepBusiness /> : null}
          {step === 2 || step === 3 ? <StepService /> : null}
          {step === 4 ? <StepSchedule /> : null}
          {step === 5 ? <StepIntegrations /> : null}
          {step === 6 ? <StepPayments /> : null}
          {step === 7 ? <StepWebsiteTemplate /> : null}
          {step === 8 ? <StepFinish /> : null}
        </main>
      </div>
    </InstallWizardProvider>
  );
}
