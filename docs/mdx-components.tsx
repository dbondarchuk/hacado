import { useMDXComponents as getThemeComponents } from "nextra-theme-docs";
import type { MDXComponents } from "nextra/mdx-components";
import { Callout } from "nextra/components";
import { BetaAccess } from "./components/beta-access";
import { PlanRequirement } from "./components/plan-requirement";

const themeComponents = getThemeComponents();

export function useMDXComponents(components?: MDXComponents) {
  return {
    ...themeComponents,
    ...components,
    Callout,
    BetaAccess,
    PlanRequirement,
  };
}
