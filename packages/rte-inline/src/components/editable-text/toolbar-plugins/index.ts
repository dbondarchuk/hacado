import type { ToolbarFeatureKey } from "../../../lib/toolbar-feature-layout";
import type {
  ToolbarGroupSpec,
  ToolbarPluginContext,
} from "../toolbar-context";
import { createBlockToolbarGroup } from "./block";
import { createColorToolbarGroup } from "./color";
import { createFontToolbarGroup } from "./font";
import { createHistoryToolbarGroup } from "./history";
import { createMarksToolbarGroup } from "./marks";

export const toolbarFeatures: Record<
  ToolbarFeatureKey,
  (context: ToolbarPluginContext) => ToolbarGroupSpec
> = {
  history: createHistoryToolbarGroup,
  block: createBlockToolbarGroup,
  font: createFontToolbarGroup,
  color: createColorToolbarGroup,
  marks: createMarksToolbarGroup,
};
