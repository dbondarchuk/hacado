import { LogoMark } from "@/components/logo";
import { Navbar } from "nextra-theme-docs";

export const docsNavbar = (
  <Navbar logo={<LogoMark />}>
    <a className="nav-text-link" href="https://hacado.com">
      Website
    </a>
    <a className="nav-text-link" href="https://app.hacado.com/auth/signin">
      Log in
    </a>
  </Navbar>
);

export const docsNextThemes = {
  attribute: "class" as const,
  defaultTheme: "system",
  disableTransitionOnChange: true,
  storageKey: "theme",
};
