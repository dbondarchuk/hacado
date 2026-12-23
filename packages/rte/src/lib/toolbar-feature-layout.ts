export type ToolbarMode = {
  inline: boolean;
  caretToolbar: boolean;
  blockType: string;
  variant?: "full" | "markdown";
  markdownTableCell?: boolean;
};

export const toolbarFeatureKeys = [
  "history",
  "block",
  "font",
  "color",
  "marks",
] as const;

export type ToolbarFeatureKey = (typeof toolbarFeatureKeys)[number];

type ToolbarFeatureLayout = { key: ToolbarFeatureKey; items: string[] };

const layouts: Record<
  ToolbarFeatureKey,
  (mode: ToolbarMode) => ToolbarFeatureLayout | null
> = {
  history: () => ({ key: "history", items: ["undo", "redo"] }),
  block: ({ inline, blockType, variant, markdownTableCell }) =>
    inline || markdownTableCell
      ? null
      : {
          key: "block",
          items: [
            "paragraph",
            ...(variant !== "markdown" && ["ul", "ol"].includes(blockType)
              ? ["listStyle"]
              : []),
          ],
        },
  font: ({ caretToolbar, variant }) =>
    caretToolbar || variant === "markdown"
      ? null
      : { key: "font", items: ["fontSize", "fontFamily", "fontWeight"] },
  color: ({ caretToolbar, variant }) =>
    caretToolbar || variant === "markdown"
      ? null
      : { key: "color", items: ["textColor", "highlightColor"] },
  marks: ({ inline, caretToolbar, variant }) => ({
    key: "marks",
    items: [
      "bold",
      "italic",
      ...(variant === "markdown" ? [] : ["underline"]),
      "inlineCode",
      ...(!inline
        ? [
            ...(!caretToolbar ? ["link"] : []),
            "image",
            ...(variant === "markdown" ? [] : ["table", "alignment"]),
          ]
        : []),
    ],
  }),
};

export function toolbarLayoutGroups(mode: ToolbarMode): ToolbarFeatureLayout[] {
  return toolbarFeatureKeys.flatMap((key) => {
    const group = layouts[key](mode);
    return group ? [group] : [];
  });
}
