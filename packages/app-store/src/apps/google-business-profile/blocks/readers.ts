import { ReaderDocumentBlocksDictionary } from "@hacado/builder/reader";
import { GoogleBusinessProfileBlocksSchema } from "./block-schemas";
import { GoogleReviewsContainerReader } from "./reviews-container/reader";

export const GoogleBusinessProfileReaders: ReaderDocumentBlocksDictionary<
  typeof GoogleBusinessProfileBlocksSchema
> = {
  GoogleReviewsContainer: {
    Reader: GoogleReviewsContainerReader as any,
  },
};
