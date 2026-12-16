import type { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import {
  IMAGE_AI_CAPABILITIES,
  LAYOUT_AI_CAPABILITIES,
  TEXT_AI_CAPABILITIES,
} from "./ai-capabilities";
import { AvatarPropsDefaults } from "./avatar/defaults";
import { ButtonPropsDefaults } from "./button/defaults";
import { ColumnsContainerPropsDefaults } from "./columns-container/defaults";
import { ConditionalContainerPropsDefaults } from "./conditional-container/defaults";
import { ContainerPropsDefaults } from "./container/defaults";
import { CustomHTMLPropsDefaults } from "./custom-html/defaults";
import { DividerPropsDefaults } from "./divider/defaults";
import { EmailLayoutDefaultProps } from "./email-layout/schema";
import { ForeachContainerPropsDefaults } from "./foreach-container/defaults";
import { HeadingPropsDefaults } from "./heading/defaults";
import { ImagePropsDefaults } from "./image/defaults";
import { OnlineMeetingPropsDefaults } from "./online-meeting/defaults";
import { SpacerPropsDefaults } from "./spacer/defaults";
import { TextPropsDefaults } from "./text/defaults";

export const EditorBlocksDefinition = {
  Avatar: {
    displayName: "builder.emailBuilder.blocks.avatar.displayName",
    defaultValue: AvatarPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.images",
    capabilities: ["image", "media", "block"],
    aiCapabilities: IMAGE_AI_CAPABILITIES,
    tags: ["image", "media"],
  },
  Image: {
    displayName: "builder.emailBuilder.blocks.image.displayName",
    defaultValue: ImagePropsDefaults,
    category: "builder.emailBuilder.blocks.categories.images",
    capabilities: ["image", "media", "block"],
    aiCapabilities: IMAGE_AI_CAPABILITIES,
    tags: ["image", "media"],
  },
  Button: {
    displayName: "builder.emailBuilder.blocks.button.displayName",
    defaultValue: ButtonPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.text",
    capabilities: ["button", "action", "link", "block"],
    tags: ["button", "action", "link"],
  },
  Heading: {
    displayName: "builder.emailBuilder.blocks.heading.displayName",
    defaultValue: HeadingPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.text",
    capabilities: ["heading", "title", "block"],
    aiCapabilities: TEXT_AI_CAPABILITIES,
    tags: ["heading", "title"],
  },
  Text: {
    displayName: "builder.emailBuilder.blocks.text.displayName",
    defaultValue: TextPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.text",
    capabilities: ["text", "block"],
    aiCapabilities: TEXT_AI_CAPABILITIES,
    tags: ["text", "block"],
  },
  Divider: {
    displayName: "builder.emailBuilder.blocks.divider.displayName",
    defaultValue: DividerPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.dividers",
    capabilities: ["divider", "block"],
    tags: ["divider"],
  },
  Spacer: {
    displayName: "builder.emailBuilder.blocks.spacer.displayName",
    defaultValue: SpacerPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.dividers",
    capabilities: ["spacer", "block"],
    tags: ["spacer"],
  },
  EmailLayout: {
    displayName: "builder.emailBuilder.blocks.emailLayout.displayName",
    defaultValue: EmailLayoutDefaultProps,
    category: "builder.emailBuilder.blocks.categories.layout",
    capabilities: ["layout"],
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["layout"],
  },
  Container: {
    displayName: "builder.emailBuilder.blocks.container.displayName",
    defaultValue: ContainerPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.containers",
    capabilities: ["container", "layout", "block"],
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["container", "layout"],
  },
  Columns: {
    displayName: "builder.emailBuilder.blocks.columnsContainer.displayName",
    defaultValue: ColumnsContainerPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.containers",
    capabilities: ["columns", "layout", "block", "container"],
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["columns", "container"],
  },
  ConditionalContainer: {
    displayName: "builder.emailBuilder.blocks.conditionalContainer.displayName",
    defaultValue: ConditionalContainerPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.containers",
    capabilities: ["conditional", "layout", "block"],
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["conditional"],
  },
  ForeachContainer: {
    displayName: "builder.emailBuilder.blocks.foreachContainer.displayName",
    defaultValue: ForeachContainerPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.containers",
    capabilities: ["foreach", "layout", "block"],
    aiCapabilities: LAYOUT_AI_CAPABILITIES,
    tags: ["foreach"],
  },
  CustomHTML: {
    displayName: "builder.emailBuilder.blocks.customHtml.displayName",
    defaultValue: CustomHTMLPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.layout",
    capabilities: ["html", "block"],
    tags: ["html"],
  },
  OnlineMeeting: {
    displayName: "builder.emailBuilder.blocks.onlineMeeting.displayName",
    defaultValue: OnlineMeetingPropsDefaults,
    category: "builder.emailBuilder.blocks.categories.onlineMeeting",
    capabilities: ["online-meeting", "block"],
    tags: ["online-meeting"],
  },
} satisfies Record<string, Partial<EditorDocumentBlocksDictionary[string]>>;
