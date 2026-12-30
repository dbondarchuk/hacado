import { Suspense } from "react";
import { GOOGLE_REVIEWS_ARG } from "../../service/reviews-query";
import { GoogleReviewsContainerSkeleton } from "./component";
import { GoogleReviewsContainerEditorWrapper } from "./editor-wrapper";
import { GoogleReviewsContainerReaderProps } from "./schema";
import { GoogleReviewsContainerServerWrapper } from "./server-wrapper";

const isServer = typeof window === "undefined";

export const GoogleReviewsContainerReader = ({
  style,
  props,
  block,
  args,
  isEditor,
  ...rest
}: GoogleReviewsContainerReaderProps & { isEditor?: boolean }) => {
  const metadata = block.metadata;
  const appId = metadata?.gbpAppId;

  if (isEditor || !isServer) {
    return (
      <GoogleReviewsContainerEditorWrapper
        props={props}
        style={style}
        blockBase={block.base}
        restProps={rest}
        appId={appId}
        args={args}
      />
    );
  }

  return (
    <Suspense
      fallback={
        <GoogleReviewsContainerSkeleton
          take={props?.take}
          children={props?.children ?? []}
          style={style}
          arrayName={props?.arrayName || GOOGLE_REVIEWS_ARG}
          blockBase={block.base}
          restProps={rest}
          isEditor={false}
          appId={appId}
          args={args}
        />
      }
    >
      <GoogleReviewsContainerServerWrapper
        props={props}
        style={style}
        blockBase={block.base}
        restProps={rest}
        appId={appId}
        args={args}
      />
    </Suspense>
  );
};
