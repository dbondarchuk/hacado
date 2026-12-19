import type {
  TEditorBlock,
  TEditorConfiguration,
} from "../../../documents/editor/core";
import type { LayoutTemplateDefinition } from "../../../documents/types";

export function applyLayoutContent(
  document: TEditorConfiguration,
  children: TEditorBlock[],
  template: LayoutTemplateDefinition,
  useSuggestedStyles: boolean,
  includeChrome = false,
): TEditorConfiguration {
  const data = { ...document.data, children };
  if (template.suggestedStyles) {
    if (useSuggestedStyles) {
      data.templateStyling = template.suggestedStyles;
      data.templateStylingIncludesChrome = includeChrome;
    } else {
      delete data.templateStyling;
      delete data.templateStylingIncludesChrome;
    }
  }

  return { ...document, data };
}
