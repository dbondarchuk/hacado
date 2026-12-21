import * as z from "zod";

/** Page-builder content remains open-ended because available blocks vary by app. */
export const pageContentSchema = z.any().meta({
  title: "PageContent",
  description:
    "PageContent is a page-builder document. Its block data and children depend on the blocks used in the page or footer.",
  examples: [
    {
      id: "page-root",
      type: "PageLayout",
      data: { fontFamily: "PRIMARY", fullWidth: true, children: [] },
    },
  ],
});
