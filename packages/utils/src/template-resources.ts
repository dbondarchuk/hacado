import type { TemplateResourceDefinition } from "@hacado/types/communication";

/** Provider metadata shared by selectors, rendering, and builder preparation. */
export const templateResourceDefinitions: TemplateResourceDefinition[] = [
  {
    provider: "core:discount",
    asset: "discount",
    roots: ["discountOffer"],
    feature: "discounts",
    permissions: [{ resource: "discount", action: "read" }],
    label: "avoInsights.selectDiscount",
    insightLabel: "admin.avoInsights.discountMaterial",
    suggestedForDetectors: ["revenue", "retention"],
    hint: "avoInsights.discountCodeHint",
    examples: {
      discountOffer: {
        name: "Example offer",
        code: "EXAMPLE10",
        valueFormatted: "10%",
        expiresAtFormatted: "December 31, 2026",
      },
    },
    instructions:
      "Describe the selected offer using {{discountOffer.valueFormatted}} and {{discountOffer.code}} in the body. Use these variables verbatim; never include actual resource values as literal text.",
    requiredVariables: ["discountOffer.code", "discountOffer.valueFormatted"],
    privateVariables: ["discountOffer.code", "discountOffer.valueFormatted"],
  },
];

/** Roots that remain resource-backed even when their app is unavailable. */
const appResourceContracts = [
  { roots: ["paymentLink", "payment"], guardRoot: "paymentLink" },
];

export function hasUnavailableRequiredTemplateResource(
  content: unknown,
  available: Array<{ roots: string[] }>,
): boolean {
  return appResourceContracts.some((contract) =>
    contract.roots.some(
      (root) =>
        requiresTemplateVariable(content, root, contract.guardRoot) &&
        !available.some((provider) => provider.roots.includes(root)),
    ),
  );
}

export function usesTemplateResource(
  value: unknown,
  definition: Pick<TemplateResourceDefinition, "roots">,
): boolean {
  return definition.roots.some((root) => usesTemplateVariable(value, root));
}

/** Find a variable root in template tags and builder conditional expressions. */
export function usesTemplateVariable(value: unknown, root: string): boolean {
  const escaped = root.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const word = new RegExp(`(^|[^A-Za-z0-9_.])${escaped}(?![A-Za-z0-9_])`);
  const visit = (item: unknown, key?: string): boolean => {
    if (typeof item === "string") {
      return key === "condition"
        ? word.test(item)
        : [...item.matchAll(/\{\{[\s\S]*?\}\}/g)].some((match) =>
            word.test(match[0]),
          );
    }

    if (Array.isArray(item)) return item.some((entry) => visit(entry));

    return (
      !!item &&
      typeof item === "object" &&
      Object.entries(item).some(([name, child]) => visit(child, name))
    );
  };

  return visit(value);
}

/** A guarded variable may be omitted when the conditional block is not shown. */
export function requiresTemplateVariable(
  value: unknown,
  variable: string,
  guardVariable = variable,
): boolean {
  const escaped = guardVariable.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const section = new RegExp(
    `\\{\\{\\s*#\\s*${escaped}\\s*\\}\\}[\\s\\S]*?\\{\\{\\s*\\/\\s*${escaped}\\s*\\}\\}`,
    "g",
  );

  const control = new RegExp(`\\{\\{\\s*[#^/]\\s*${escaped}\\s*\\}\\}`, "g");
  const visit = (item: unknown): boolean => {
    if (typeof item === "string") {
      return usesTemplateVariable(
        item.replace(section, "").replace(control, ""),
        variable,
      );
    }

    if (Array.isArray(item)) return item.some(visit);
    if (!item || typeof item !== "object") return false;

    const object = item as Record<string, any>;
    if (
      object.type === "ConditionalContainer" &&
      typeof object.data?.props?.condition === "string" &&
      object.data.props.condition.trim() === guardVariable
    ) {
      return visit(object.data.props.otherwise);
    }

    return Object.values(object).some(visit);
  };

  return visit(value);
}
