import { ReaderChildren } from "@hacado/builder/reader";
import {
  BlockStyle,
  generateClassName,
  ReplaceOriginalColors,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@hacado/ui/dialog";
import { ScrollArea } from "@hacado/ui/scroll-area";
import { Popup } from "./popup";
import { PopupReaderProps } from "./schema";
import { styles } from "./styles";

export const PopupReader = ({
  props,
  style,
  block,
  isEditor,
  ...rest
}: PopupReaderProps) => {
  const title = props?.title?.children || [];
  const subtitle = props?.subtitle?.children || [];
  const buttons = props?.buttons?.children || [];
  const content = props?.content?.children || [];
  const overlay = props?.overlay;
  const noClose = props?.noClose;
  const className = generateClassName();
  const base = block.base;

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <Popup
        blockId={block.id}
        show={props.show}
        isEditor={isEditor}
        id={base?.id}
        className={cn(className, base?.className)}
        overlay={overlay}
        noClose={noClose}
      >
        <ReplaceOriginalColors />
        <DialogHeader>
          <DialogTitle>
            <ReaderChildren children={title} rest={rest} />
          </DialogTitle>
          <DialogDescription>
            <ReaderChildren children={subtitle} rest={rest} />
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[70svh]">
          <ReaderChildren children={content} rest={rest} />
        </ScrollArea>
        <DialogFooter>
          <ReaderChildren children={buttons} rest={rest} />
        </DialogFooter>
      </Popup>
    </>
  );
};
