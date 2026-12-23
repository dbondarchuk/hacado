import {
  Reader,
  TReaderProps,
  renderElementToStaticMarkup as baseRenderToStaticMarkup,
} from "@hacado/builder/reader";
import { BaseZodDictionary } from "@hacado/builder/types";
import juice from "juice";
import { ReaderBlocks } from "../blocks/reader";

export async function renderToStaticMarkup<T extends BaseZodDictionary>(
  props: Omit<TReaderProps<T>, "blocks">,
) {
  const element = (
    <html>
      <head />
      <body>
        <Reader {...props} blocks={ReaderBlocks} />
      </body>
    </html>
  );

  const rendered = await baseRenderToStaticMarkup(element);
  const markup = juice(rendered, {
    preserveImportant: true,
  });

  return "<!DOCTYPE html>" + markup;
}
