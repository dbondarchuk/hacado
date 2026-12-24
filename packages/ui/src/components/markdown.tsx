import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { cn } from "../utils/cn";

export type MarkdownProps = {
  markdown: string;
  className?: string;
  prose?: "prose" | "none" | "simple";
  components?: Components;
};

export const Markdown: React.FC<MarkdownProps> = ({
  markdown,
  className,
  prose = "prose",
  components,
}) => {
  return (
    <div
      className={cn(
        "text-foreground text-[var(--value-foreground-color)] [&_a]:underline",
        prose === "prose" &&
          "[&_p]:py-4 [&_li]:list-inside [&_li]:pl-8 [&_ul_li]:list-disc prose prose-slate",
        prose === "simple" && "[&_p]:my-2 prose prose-slate [&_li]:my-0",
        className,
      )}
    >
      <ReactMarkdown
        components={components}
        remarkPlugins={[remarkGfm, remarkBreaks]}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
};
