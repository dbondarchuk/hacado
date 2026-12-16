import { AvatarPropsSchema } from "./avatar/schema";
import { ButtonPropsSchema } from "./button/schema";
import { ColumnsContainerPropsSchema } from "./columns-container/schema";
import { ConditionalContainerPropsSchema } from "./conditional-container/schema";
import { ContainerPropsSchema } from "./container/schema";
import { CustomHTMLPropsSchema } from "./custom-html/schema";
import { DividerPropsSchema } from "./divider/schema";
import EmailLayoutPropsSchema from "./email-layout/schema";
import { ForeachContainerPropsSchema } from "./foreach-container/schema";
import { HeadingPropsSchema } from "./heading/schema";
import { ImagePropsSchema } from "./image/schema";
import { OnlineMeetingPropsSchema } from "./online-meeting/schema";
import { SpacerPropsSchema } from "./spacer/schema";
import { TextPropsSchema } from "./text/schema";

export const EditorBlocksSchema = {
  Avatar: AvatarPropsSchema,
  Image: ImagePropsSchema,
  Button: ButtonPropsSchema,
  Heading: HeadingPropsSchema,
  Text: TextPropsSchema,
  Divider: DividerPropsSchema,
  Spacer: SpacerPropsSchema,
  EmailLayout: EmailLayoutPropsSchema,
  Container: ContainerPropsSchema,
  Columns: ColumnsContainerPropsSchema,
  ConditionalContainer: ConditionalContainerPropsSchema,
  ForeachContainer: ForeachContainerPropsSchema,
  CustomHTML: CustomHTMLPropsSchema,
  OnlineMeeting: OnlineMeetingPropsSchema,
};
