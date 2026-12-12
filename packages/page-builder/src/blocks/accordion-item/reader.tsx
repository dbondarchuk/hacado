import { ReaderChildren } from "@hacado/builder/reader";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { cn } from "@hacado/ui/cn";
import { AccordionItemInternal } from "./accordion-item";
import { AccordionItemReaderProps } from "./schema";
import { styles } from "./styles";

export const AccordionItem = ({
  props,
  style,
  block,
  ...rest
}: AccordionItemReaderProps) => {
  const title = props?.title?.children || [];
  const content = props?.content?.children || [];
  const className = generateClassName();
  const base = block.base;

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <div
        className={cn(
          "border border-gray-200 rounded-lg",
          className,
          base?.className,
        )}
        id={base?.id}
      >
        <AccordionItemInternal
          itemId={block.id}
          title={
            <>
              <ReaderChildren children={title} rest={rest} />
            </>
          }
          content={
            <>
              <ReaderChildren children={content} rest={rest} />
            </>
          }
        />
      </div>
    </>
  );
};
