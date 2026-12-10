import { Suspense } from "react";
import { InstagramMediaContainerSkeleton } from "./component";
import { InstagramMediaContainerEditorWrapper } from "./editor-wrapper";
import { InstagramMediaContainerReaderProps } from "./schema";
import { InstagramMediaContainerServerWrapper } from "./server-wrapper";

const isServer = typeof window === "undefined";

export const InstagramMediaContainerReader = ({
  style,
  props,
  block,
  args,
  isEditor,
  ...rest
}: InstagramMediaContainerReaderProps & { isEditor?: boolean }) => {
  const metadata = block.metadata;
  const appId = metadata?.instagramAppId;

  if (isEditor || !isServer) {
    return (
      <InstagramMediaContainerEditorWrapper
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
        <InstagramMediaContainerSkeleton
          take={props?.take}
          children={props?.children ?? []}
          style={style}
          itemName={props?.itemName || "media"}
          blockBase={block.base}
          restProps={rest}
          isEditor={false}
          appId={appId}
          args={args}
        />
      }
    >
      <InstagramMediaContainerServerWrapper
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
