"use client";

import { cn } from "@hacado/ui/cn";
import { ScrollArea } from "@hacado/ui/scroll-area";
import { ChevronDown } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export function AiChatShell(props: {
  title?: ReactNode;
  emptyHint?: ReactNode;
  isEmpty?: boolean;
  messages: ReactNode;
  composer: ReactNode;
  /** Extra content below messages (e.g. global apply error). */
  afterMessages?: ReactNode;
  className?: string;
  /** Dependencies that should scroll the transcript to the bottom. */
  scrollDeps?: unknown[];
  /** Reset the scroll position when opening or starting a different conversation. */
  scrollResetDeps?: unknown[];
  /** Show a control to return to the latest message while work is in progress. */
  jumpToLatestLabel?: string;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const followingRef = useRef(true);
  const [following, setFollowing] = useState(true);

  useEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport) return;

    const onScroll = () => {
      followingRef.current =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <=
        48;

      setFollowing(followingRef.current);
    };

    viewport.addEventListener("scroll", onScroll, { passive: true });
    return () => viewport.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    followingRef.current = true;
    setFollowing(true);
    const viewport = viewportRef.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, props.scrollResetDeps ?? []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport && followingRef.current) {
      viewport.scrollTop = viewport.scrollHeight;
    }
  }, props.scrollDeps ?? []);

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col overflow-hidden pt-2",
        props.className,
      )}
    >
      {props.title ? (
        <div className="flex shrink-0 items-center gap-2 px-1 pb-3 pt-1 text-sm font-medium">
          {props.title}
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <ScrollArea
          className="absolute inset-0 h-full"
          viewportRef={viewportRef}
        >
          <div className="flex flex-col gap-4 px-1 pb-2">
            {props.isEmpty ? (
              <div className="text-muted-foreground px-1 text-xs leading-relaxed">
                {props.emptyHint}
              </div>
            ) : null}
            {props.messages}
            {props.afterMessages}
          </div>
        </ScrollArea>
        {props.jumpToLatestLabel && !following ? (
          <button
            type="button"
            aria-label={props.jumpToLatestLabel}
            title={props.jumpToLatestLabel}
            className="border-border bg-background text-foreground hover:bg-muted focus-visible:ring-ring absolute bottom-3 left-1/2 z-50 flex h-8 -translate-x-1/2 items-center justify-center gap-1 rounded-full border px-3 shadow-md focus-visible:outline-none focus-visible:ring-2"
            onClick={() => {
              followingRef.current = true;
              setFollowing(true);
              const viewport = viewportRef.current;
              if (viewport) viewport.scrollTop = viewport.scrollHeight;
            }}
          >
            <span
              aria-hidden="true"
              className="size-1.5 animate-bounce rounded-full bg-current motion-reduce:animate-none"
            />
            <span
              aria-hidden="true"
              className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:150ms] motion-reduce:animate-none"
            />
            <span
              aria-hidden="true"
              className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:300ms] motion-reduce:animate-none"
            />
            <ChevronDown aria-hidden="true" className="ml-0.5 size-3.5" />
          </button>
        ) : null}
      </div>

      {props.composer}
    </div>
  );
}
