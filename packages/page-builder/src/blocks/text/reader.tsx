import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import { BodyTextReader } from "@hacado/rte-inline/reader";
import { richTextValueSchema } from "@hacado/rte-inline/schema";
import { cn } from "@hacado/ui/cn";
import { TextReaderProps } from "./schema";
import { styles } from "./styles";
import { getDefaults } from "./styles.default";

export const TextReader = ({ props, style, block }: TextReaderProps) => {
  const defaults = getDefaults({ props, style }, false);

  const className = generateClassName();
  const base = block.base;

  return (
    <>
      <BlockStyle
        name={className}
        styleDefinitions={styles}
        styles={style}
        defaults={defaults}
      />
      <div className={cn(className, base?.className)} id={base?.id}>
        <BodyTextReader
          value={
            richTextValueSchema.safeParse(props?.value).success
              ? props?.value
              : []
          }
        />
      </div>
    </>
  );
};
