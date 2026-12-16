import type { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { AllKeys } from "@hacado/i18n";
import { FormsAdminKeys, FormsAdminNamespace } from "../translations/types";
import { FormBlockPropsDefaults } from "./form/defaults";

export const FormsEditorsDefinition = {
  Form: {
    displayName: "app_forms_admin.block.displayName" satisfies AllKeys<
      FormsAdminNamespace,
      FormsAdminKeys
    >,
    defaultValue: FormBlockPropsDefaults,
    category: "app_forms_admin.block.category" satisfies AllKeys<
      FormsAdminNamespace,
      FormsAdminKeys
    >,
    capabilities: ["block", "form"],
    tags: ["form"],
    aiCapabilities: [
      {
        id: "improve_form_copy",
        label: "Improve form copy",
        labelKey: "app_forms_admin.block.ai.improveFormCopy" satisfies AllKeys<
          FormsAdminNamespace,
          FormsAdminKeys
        >,
        description: "Improve field labels, placeholders, and helper text",
        kind: "generative",
      },
      {
        id: "custom_instruction",
        label: "Ask Avo",
        labelKey: "app_forms_admin.block.ai.askAi" satisfies AllKeys<
          FormsAdminNamespace,
          FormsAdminKeys
        >,
        description: "Run a custom instruction on this form block",
        kind: "generative",
      },
    ],
  },
} satisfies Record<string, Partial<EditorDocumentBlocksDictionary[string]>>;

export const FormsBlocksDefaultMetadata = (
  _appName: string,
  appId: string,
): Record<string, unknown> => ({
  formsAppId: appId,
});
