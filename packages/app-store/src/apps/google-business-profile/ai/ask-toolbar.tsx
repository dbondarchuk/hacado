"use client";

import { Button } from "@hacado/ui/button";
import { DropdownMenuItem } from "@hacado/ui/dropdown-menu";
import { SplitButton } from "@hacado/ui/split-button";
import { Sparkles } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const TOOLBAR_GAP_PX = 4;
const ASK_AI_BUTTON_CLASS = "h-7 shrink-0 gap-1.5 text-xs";
const ACTION_BUTTON_CLASS = "h-7 shrink-0 px-2 text-xs";

export type GbpAskAiAction = {
  id: string;
  label: string;
};

export function GbpAskAiToolbar(props: {
  actions: GbpAskAiAction[];
  disabled?: boolean;
  openLabel: string;
  onOpenAvo: () => void;
  onQuickAction: (action: GbpAskAiAction) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(props.actions.length);

  const fitActions = useCallback((available: number, askWidth: number) => {
    const measure = measureRef.current;
    if (!measure) return 0;

    const actionNodes = Array.from(
      measure.querySelectorAll<HTMLElement>("[data-measure-action]"),
    );

    let used = askWidth;
    let count = 0;

    for (const node of actionNodes) {
      const next = used + TOOLBAR_GAP_PX + node.offsetWidth;
      if (next > available) break;

      used = next;
      count += 1;
    }

    return count;
  }, []);

  const recompute = useCallback(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;

    const available = container.clientWidth;
    const plainAsk =
      measure.querySelector<HTMLElement>("[data-measure-ask]")?.offsetWidth ??
      0;

    const splitAsk =
      measure.querySelector<HTMLElement>("[data-measure-ask-split]")
        ?.offsetWidth ?? plainAsk;

    const allFit = fitActions(available, plainAsk);
    if (allFit >= props.actions.length) {
      setVisibleCount(props.actions.length);
      return;
    }

    setVisibleCount(fitActions(available, splitAsk));
  }, [fitActions, props.actions.length]);

  useLayoutEffect(() => {
    recompute();
  }, [props.actions, recompute]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => recompute());
    observer.observe(container);

    return () => observer.disconnect();
  }, [recompute]);

  const visibleActions = props.actions.slice(0, visibleCount);
  const overflowActions = props.actions.slice(visibleCount);
  const useSplit = overflowActions.length > 0;
  const askLabel = (
    <>
      <Sparkles className="size-3.5" />
      {props.openLabel}
    </>
  );

  const overflowMenu = overflowActions.map((action) => (
    <DropdownMenuItem
      key={action.id}
      disabled={props.disabled}
      onSelect={() => props.onQuickAction(action)}
    >
      {action.label}
    </DropdownMenuItem>
  ));

  return (
    <div
      ref={containerRef}
      className="relative flex min-w-0 w-full items-center"
    >
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute inset-x-0 top-0 flex h-0 overflow-hidden whitespace-nowrap"
      >
        <Button
          type="button"
          size="sm"
          variant="secondary"
          data-measure-ask=""
          className={ASK_AI_BUTTON_CLASS}
          tabIndex={-1}
        >
          {askLabel}
        </Button>
        <div data-measure-ask-split="" className="inline-flex items-stretch">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className={ASK_AI_BUTTON_CLASS}
            tabIndex={-1}
          >
            {askLabel}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-7 rounded-l-none border-l-0 px-2"
            tabIndex={-1}
          >
            ▾
          </Button>
        </div>
        {props.actions.map((action) => (
          <Button
            key={action.id}
            type="button"
            size="sm"
            variant="ghost"
            data-measure-action={action.id}
            className={ACTION_BUTTON_CLASS}
            tabIndex={-1}
          >
            {action.label}
          </Button>
        ))}
      </div>
      <div className="flex min-w-0 items-center gap-1 overflow-hidden">
        <div className="shrink-0">
          {useSplit ? (
            <SplitButton
              type="button"
              size="sm"
              variant="secondary"
              className={ASK_AI_BUTTON_CLASS}
              disabled={props.disabled}
              onClick={props.onOpenAvo}
              dropdownChildren={overflowMenu}
            >
              {askLabel}
            </SplitButton>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className={ASK_AI_BUTTON_CLASS}
              disabled={props.disabled}
              onClick={props.onOpenAvo}
            >
              {askLabel}
            </Button>
          )}
        </div>
        {visibleActions.map((action) => (
          <Button
            key={action.id}
            type="button"
            size="sm"
            variant="ghost"
            className={ACTION_BUTTON_CLASS}
            disabled={props.disabled}
            onClick={() => props.onQuickAction(action)}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
