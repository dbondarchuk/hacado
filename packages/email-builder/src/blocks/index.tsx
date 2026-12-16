import { TEditorBlock } from "@hacado/builder/editor";
import { generateId } from "@hacado/builder/helpers";
import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import {
  CircleUserRound,
  Code,
  Columns3,
  CopyPlus,
  Heading,
  Image,
  Layout,
  RectangleHorizontal,
  Repeat2,
  ShieldQuestion,
  SquareMousePointer,
  SquareSplitVertical,
  Text,
  Video,
} from "lucide-react";
import { EditorBlocksDefinition } from "./index.definition";

import { AvatarConfiguration, AvatarEditor, AvatarToolbar } from "./avatar";
import { ButtonConfiguration, ButtonEditor, ButtonToolbar } from "./button";
import {
  ColumnsContainerConfiguration,
  ColumnsContainerToolbar,
} from "./columns-container";
import { ColumnsContainerEditor } from "./columns-container/editor";
import {
  ConditionalContainerConfiguration,
  ConditionalContainerEditor,
} from "./conditional-container";
import {
  ContainerConfiguration,
  ContainerEditor,
  ContainerToolbar,
} from "./container";
import {
  CustomHTMLConfiguration,
  CustomHTMLEditor,
  CustomHTMLToolbar,
} from "./custom-html";
import { DividerConfiguration, DividerEditor, DividerToolbar } from "./divider";
import {
  EmailLayoutConfiguration,
  EmailLayoutEditor,
  EmailLayoutToolbar,
} from "./email-layout";
import {
  EmailLayoutDefaultProps,
  EmailLayoutProps,
} from "./email-layout/schema";
import {
  ForeachContainerConfiguration,
  ForeachContainerEditor,
} from "./foreach-container";
import { HeadingConfiguration, HeadingEditor, HeadingToolbar } from "./heading";
import { ImageConfiguration, ImageEditor, ImageToolbar } from "./image";
import {
  OnlineMeetingConfiguration,
  OnlineMeetingEditor,
} from "./online-meeting";
import { EditorBlocksSchema } from "./schema";
import { SpacerConfiguration, SpacerEditor, SpacerToolbar } from "./spacer";
import { TextConfiguration, TextEditor, TextToolbar } from "./text";

export const EditorBlocks: EditorDocumentBlocksDictionary<
  typeof EditorBlocksSchema
> = {
  Avatar: {
    ...EditorBlocksDefinition.Avatar,
    icon: <CircleUserRound />,
    Editor: AvatarEditor,
    Configuration: AvatarConfiguration,
    Toolbar: AvatarToolbar,
  },
  Image: {
    ...EditorBlocksDefinition.Image,
    icon: <Image />,
    Editor: ImageEditor,
    Configuration: ImageConfiguration,
    Toolbar: ImageToolbar,
  },
  Button: {
    ...EditorBlocksDefinition.Button,
    icon: <SquareMousePointer />,
    Editor: ButtonEditor,
    Configuration: ButtonConfiguration,
    Toolbar: ButtonToolbar,
  },
  Heading: {
    ...EditorBlocksDefinition.Heading,
    icon: <Heading />,
    Configuration: HeadingConfiguration,
    Editor: HeadingEditor,
    Toolbar: HeadingToolbar,

    disable: {
      keyboardShortcuts: {
        delete: true,
        moveUp: true,
        moveDown: true,
      },
    },
  },
  Text: {
    ...EditorBlocksDefinition.Text,
    icon: <Text />,
    Editor: TextEditor,
    Configuration: TextConfiguration,
    Toolbar: TextToolbar,

    disable: {
      keyboardShortcuts: {
        delete: true,
        moveUp: true,
        moveDown: true,
        pasteImage: true,
        undoRedo: true,
      },
    },
  },
  Divider: {
    ...EditorBlocksDefinition.Divider,
    icon: <SquareSplitVertical />,
    Editor: DividerEditor,
    Configuration: DividerConfiguration,
    Toolbar: DividerToolbar,
  },
  Spacer: {
    ...EditorBlocksDefinition.Spacer,
    icon: <RectangleHorizontal />,
    Editor: SpacerEditor,
    Configuration: SpacerConfiguration,
    Toolbar: SpacerToolbar,
  },
  EmailLayout: {
    ...EditorBlocksDefinition.EmailLayout,
    icon: <Layout />,
    Editor: EmailLayoutEditor,
    Configuration: EmailLayoutConfiguration,
    Toolbar: EmailLayoutToolbar,
  },
  Container: {
    ...EditorBlocksDefinition.Container,
    icon: <CopyPlus />,
    Configuration: ContainerConfiguration,
    Editor: ContainerEditor,
    Toolbar: ContainerToolbar,
  },
  Columns: {
    ...EditorBlocksDefinition.Columns,
    icon: <Columns3 />,
    Configuration: ColumnsContainerConfiguration,
    Editor: ColumnsContainerEditor,
    Toolbar: ColumnsContainerToolbar,
  },
  ConditionalContainer: {
    ...EditorBlocksDefinition.ConditionalContainer,
    icon: <ShieldQuestion />,
    Configuration: ConditionalContainerConfiguration,
    Editor: ConditionalContainerEditor,
  },
  ForeachContainer: {
    ...EditorBlocksDefinition.ForeachContainer,
    icon: <Repeat2 />,
    Configuration: ForeachContainerConfiguration,
    Editor: ForeachContainerEditor,
  },
  CustomHTML: {
    ...EditorBlocksDefinition.CustomHTML,
    icon: <Code />,
    Editor: CustomHTMLEditor,
    Configuration: CustomHTMLConfiguration,
    Toolbar: CustomHTMLToolbar,
  },
  OnlineMeeting: {
    ...EditorBlocksDefinition.OnlineMeeting,
    icon: <Video />,
    Editor: OnlineMeetingEditor,
    Configuration: OnlineMeetingConfiguration,
  },
};

export const RootBlock: TEditorBlock<Partial<EmailLayoutProps>> = {
  data: EmailLayoutDefaultProps,
  id: generateId(),
  type: "EmailLayout",
};
