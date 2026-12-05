"use client";
import { SensitiveActionProvider } from "@hacado/ui-admin-kit/payments";
import { NavigationGuardProvider } from "next-navigation-guard";
import React from "react";
import { AuthProvider } from "./auth-provider";
import ThemeProvider from "./theme-toggle/theme-provider";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <NavigationGuardProvider>
          <AuthProvider>
            <SensitiveActionProvider>{children}</SensitiveActionProvider>
          </AuthProvider>
        </NavigationGuardProvider>
      </ThemeProvider>
    </>
  );
}
