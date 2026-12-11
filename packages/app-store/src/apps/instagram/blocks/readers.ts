import { ReaderDocumentBlocksDictionary } from "@hacado/builder/reader";
import { InstagramBlocksSchema } from "./block-schemas";
import { InstagramMediaContainerReader } from "./media-container/reader";

export const InstagramReaders: ReaderDocumentBlocksDictionary<
  typeof InstagramBlocksSchema
> = {
  InstagramMediaContainer: {
    Reader: InstagramMediaContainerReader as any,
  },
};
