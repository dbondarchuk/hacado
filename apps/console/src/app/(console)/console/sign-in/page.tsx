"use client";

import { consoleBasePath } from "@/lib/paths";
import { signInErrorMessage, signInRedirectUrl } from "@/lib/sign-in";
import { Button } from "@hacado/ui/button";
import { toast } from "@hacado/ui/sonner";
import { ArrowRight, LoaderCircle, LockKeyhole } from "lucide-react";
import { useState } from "react";

export default function SignIn() {
  const [pending, setPending] = useState(false);

  const signIn = async () => {
    setPending(true);
    try {
      const base = consoleBasePath(window.location.hostname);
      const response = await fetch(`${base}/api/auth/sign-in/social`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider: "internal",
          callbackURL: base || "/",
          disableRedirect: true,
        }),
      });

      window.location.assign(await signInRedirectUrl(response));
    } catch (error) {
      toast.error("Couldn't sign in", {
        description: signInErrorMessage(error),
      });

      setPending(false);
    }
  };

  return (
    <main className="grid min-h-svh place-items-center bg-muted/50 px-5 py-12">
      <div className="w-full max-w-[440px]">
        <div
          className="mb-8 flex items-center justify-center gap-2.5 text-foreground"
          aria-label="Hacado console"
        >
          <svg className="size-8" viewBox="0 0 256 256" aria-hidden="true">
            <path
              fill="currentColor"
              d="M 80 28 L 176 28 A 52 52 0 0 1 228 80 L 228 150 A 78 78 0 0 0 150 228 L 80 228 A 52 52 0 0 1 28 176 L 28 80 A 52 52 0 0 1 80 28 Z"
            />
          </svg>
          <span className="text-2xl font-semibold tracking-tight">hacado</span>
          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          <span className="text-sm font-medium text-muted-foreground">
            console
          </span>
        </div>
        <section
          className="rounded-2xl flex flex-col gap-2 border bg-card p-6 shadow-sm sm:p-10 items-center justify-center"
          aria-labelledby="sign-in-title"
        >
          <div
            className="flex size-12 items-center justify-center rounded-xl border bg-muted text-foreground text-center"
            aria-hidden="true"
          >
            <LockKeyhole className="size-5" strokeWidth={1.6} />
          </div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground text-center">
            Hacado team workspace
          </p>
          <h1
            id="sign-in-title"
            className="text-3xl font-semibold tracking-tight text-center"
          >
            Welcome back.
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Sign in to access your internal workspace.
          </p>
          <Button
            className="h-12 w-full gap-2 rounded-lg text-sm font-medium"
            type="button"
            onClick={() => signIn()}
            disabled={pending}
          >
            {pending ? "Connecting..." : "Continue to sign in"}
            {pending ? (
              <LoaderCircle
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <ArrowRight aria-hidden="true" />
            )}
          </Button>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Use your Hacado team account to continue.
          </p>
        </section>
        <p className="mt-7 text-center text-xs font-medium uppercase tracking-widest text-muted-foreground">
          Hacado{" "}
          <span className="mx-1 text-border" aria-hidden="true">
            /
          </span>{" "}
          Internal console
        </p>
      </div>
    </main>
  );
}
