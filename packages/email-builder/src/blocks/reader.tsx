import { ReaderDocumentBlocksDictionary } from "@hacado/builder/reader";
import { AvatarReader } from "./avatar/reader";
import { Button } from "./button/reader";
import { ColumnsContainerReader } from "./columns-container/reader";
import { ConditionalContainerReader } from "./conditional-container/reader";
import { ContainerReader } from "./container/reader";
import { CustomHTML } from "./custom-html/reader";
import { DividerReader } from "./divider/reader";
import { EmailLayoutReader } from "./email-layout/reader";
import { ForeachContainerReader } from "./foreach-container/reader";
import { Heading } from "./heading/reader";
import { ImageReader } from "./image/reader";
import { OnlineMeetingReader } from "./online-meeting/reader";
import { EditorBlocksSchema } from "./schema";
import { SpacerReader } from "./spacer/reader";
import { TextReader } from "./text/reader";

export const ReaderBlocks: ReaderDocumentBlocksDictionary<
  typeof EditorBlocksSchema
> = {
  Avatar: {
    Reader: AvatarReader,
  },
  Image: {
    Reader: ImageReader,
  },
  Button: {
    Reader: Button,
  },
  Text: {
    Reader: TextReader,
  },
  Divider: {
    Reader: DividerReader,
  },
  Spacer: {
    Reader: SpacerReader,
  },
  EmailLayout: {
    Reader: EmailLayoutReader,
  },
  Heading: {
    Reader: Heading,
  },
  Container: {
    Reader: ContainerReader,
  },
  Columns: {
    Reader: ColumnsContainerReader,
  },
  ConditionalContainer: {
    Reader: ConditionalContainerReader,
  },
  ForeachContainer: {
    Reader: ForeachContainerReader,
  },
  CustomHTML: {
    Reader: CustomHTML,
  },
  OnlineMeeting: {
    Reader: OnlineMeetingReader,
  },
};
