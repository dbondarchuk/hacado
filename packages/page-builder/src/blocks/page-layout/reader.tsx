import { ReaderChildren, ReaderProps } from "@hacado/builder/reader";
import {
  getFontFamily,
  ReaderProvider,
  ReplaceOriginalColors,
} from "@hacado/page-builder-base/reader";
import { COLORS, getColorStyle } from "@hacado/page-builder-base/style";
import { cn } from "@hacado/ui/cn";
import { buildGoogleFontsUrl } from "@hacado/utils/fonts";
import { withoutAboveHeaderBlocks } from "../above-header/document";
import { PageLayoutReaderProps } from "./schema";
import { templateStylingVariables } from "./template-styling";

export const PageLayoutReader = ({
  args,
  ...props
}: ReaderProps<PageLayoutReaderProps>) => {
  const children = withoutAboveHeaderBlocks(props.children ?? []);

  return (
    <ReaderProvider reuseParent>
      {props.templateStyling?.fonts && (
        <link
          rel="stylesheet"
          href={buildGoogleFontsUrl(
            ...Object.values(props.templateStyling.fonts),
          )}
        />
      )}
      <div
        style={{
          ...templateStylingVariables(props.templateStyling),
          backgroundColor: getColorStyle(
            props.backgroundColor ?? COLORS.background.value,
          ),
          color: getColorStyle(props.textColor ?? COLORS.foreground.value),
          fontFamily: getFontFamily(props.fontFamily),
          fontSize: "16px",
          fontWeight: "400",
          letterSpacing: "0.15008px",
          lineHeight: "1.5",
          margin: "0",
          width: "100%",
          minHeight: "100%",
          display: "flex",
          flexDirection: "column",
        }}
        className="page-layout-reader"
      >
        <ReplaceOriginalColors />
        <div
          className={cn(
            "w-full flex flex-col",
            !props.fullWidth && "container mx-auto",
          )}
        >
          <ReaderChildren
            children={children}
            rest={{
              ReaderBlock: props.ReaderBlock,
              args,
              isEditor: props.isEditor,
            }}
          />
        </div>
      </div>
    </ReaderProvider>
  );
};
