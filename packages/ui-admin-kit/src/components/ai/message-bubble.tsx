"use client";

import { useI18n } from "@hacado/i18n/client";
import type { AskUserInput } from "@hacado/types/ai";
import { cn } from "@hacado/ui/cn";
import { useTimeZone } from "@hacado/ui/context";
import { Markdown } from "@hacado/ui/markdown";
import { Check, Copy, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AiAskUserCard } from "./ask-user-card";
import {
  formatUserFacingAiAnswer,
  parseUserFacingAiAnswer,
} from "./format-ask-user-answer";
import { AiThinkingSteps } from "./thinking-steps";
import type { AiChatMessage } from "./types";

function AssistantMarkdown(props: { text: string; className?: string }) {
  return (
    <Markdown
      markdown={props.text}
      prose="simple"
      className={cn(
        "text-[13px] leading-relaxed [&_p]:my-1.5 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
        "[&_ul]:my-1.5 [&_ol]:my-1.5 [&_li]:my-0.5 [&_li]:pl-0",
        "[&_table]:my-2 [&_table]:block [&_table]:w-max [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:text-[12px]",
        "[&_th]:border [&_th]:border-border [&_th]:bg-muted/50 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-medium",
        "[&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1 [&_td]:align-top",
        "[&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted/60 [&_pre]:p-2 [&_pre]:text-[12px]",
        "[&_code]:rounded [&_code]:bg-muted/50 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[12px]",
        props.className,
      )}
    />
  );
}

function CopyMessageButton(props: { text: string }) {
  const t = useI18n("admin");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;

    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      className="text-primary-foreground hover:text-primary-foreground/80 inline-flex size-5 items-center justify-center rounded-sm transition-colors"
      aria-label={copied ? t("ai.copied") : t("ai.copy")}
      onClick={() => {
        void navigator.clipboard.writeText(props.text).then(() => {
          setCopied(true);
        });
      }}
    >
      {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
    </button>
  );
}

function UserMessageBody(props: { text: string }) {
  const timeZone = useTimeZone();
  const parts = useMemo(
    () => parseUserFacingAiAnswer(props.text, timeZone),
    [props.text, timeZone],
  );

  return (
    <div className="whitespace-pre-wrap">
      {parts.map((part, index) => {
        if (part.type === "text") {
          return (
            <span key={`text-${index}`}>
              {index > 0 ? ", " : null}
              {part.text}
            </span>
          );
        }

        return (
          <span
            key={`labeled-${index}`}
            className="inline-flex items-baseline gap-1.5"
          >
            {index > 0 ? <span>, </span> : null}
            <span>{part.label}</span>
            <span className="text-primary-foreground/60 text-[11px]">
              {part.value}
            </span>
          </span>
        );
      })}
    </div>
  );
}

export function AiMessageBubble(props: {
  message: AiChatMessage;
  thinkingActive?: boolean;
  liveProgressSteps?: string[];
  elapsedLabel?: string;
  onAnswerAskUser?: (messageId: string, answer: string) => void;
  onSkipAskUser?: (messageId: string) => void;
  askUserDisabled?: boolean;
  renderAskUserInput?: (
    input: AskUserInput,
    value: string,
    onChange: (value: string, label?: string) => void,
    disabled?: boolean,
  ) => ReactNode;
  /** Content above the bubble (e.g. attached block chip). */
  before?: ReactNode;
  /** Extra sections inside the bubble after main text (proposals, errors). */
  children?: ReactNode;
  /** Action row under the bubble content. */
  actions?: ReactNode;
  showCopy?: boolean;
  /** User-message retry (e.g. after stop). Shown next to copy. */
  onRetry?: (messageId: string) => void;
  retryDisabled?: boolean;
  retryLabel?: string;
}) {
  const { message } = props;
  const timeZone = useTimeZone();
  const isUser = message.role === "user";
  const userDisplayText = useMemo(
    () =>
      isUser && message.content
        ? formatUserFacingAiAnswer(message.content, timeZone)
        : message.content,
    [isUser, message.content, timeZone],
  );

  const segments = message.segments;
  const hasSegments = Boolean(segments?.length);
  const thinkingSteps = !hasSegments
    ? props.thinkingActive
      ? ((props.liveProgressSteps?.length
          ? props.liveProgressSteps
          : message.steps) ?? [])
      : (message.steps ?? [])
    : [];

  const hasPendingAskUser = Boolean(
    message.askUser && !message.askUserAnswered,
  );

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-1",
        isUser ? "items-end" : "items-start",
      )}
    >
      {props.before}
      {!isUser &&
      !hasSegments &&
      (thinkingSteps.length || props.thinkingActive) ? (
        <AiThinkingSteps
          steps={thinkingSteps}
          active={props.thinkingActive}
          defaultOpen={props.thinkingActive}
          elapsedLabel={props.elapsedLabel}
        />
      ) : null}
      <div
        className={cn(
          "max-w-[95%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-transparent text-foreground",
        )}
      >
        {!isUser && hasSegments ? (
          <div className="flex flex-col gap-2">
            {segments!.map((segment, index) => {
              if (segment.type === "steps") {
                const isLast = index === segments!.length - 1;

                return (
                  <AiThinkingSteps
                    key={`steps-${index}`}
                    steps={segment.steps}
                    active={Boolean(props.thinkingActive && isLast)}
                    defaultOpen={Boolean(props.thinkingActive && isLast)}
                    elapsedLabel={
                      props.thinkingActive && isLast
                        ? props.elapsedLabel
                        : undefined
                    }
                  />
                );
              }

              if (!segment.text.trim()) return null;

              const textSegments = segments!.filter(
                (entry) => entry.type === "text" && entry.text.trim(),
              );

              const isLatestText =
                textSegments[textSegments.length - 1] === segment;

              return (
                <AssistantMarkdown
                  key={`text-${index}`}
                  text={segment.text}
                  className={
                    isLatestText
                      ? "text-foreground"
                      : "text-muted-foreground/80"
                  }
                />
              );
            })}
          </div>
        ) : message.content || message.replyToQuestion ? (
          <div className="space-y-1">
            {isUser && message.replyToQuestion ? (
              <div className="text-primary-foreground/70 text-[11px] leading-snug">
                {message.replyToQuestion}
              </div>
            ) : null}
            {message.content ? (
              isUser ? (
                <UserMessageBody text={message.content} />
              ) : (
                <AssistantMarkdown text={message.content} />
              )
            ) : null}
          </div>
        ) : props.thinkingActive ? null : message.content ? (
          isUser ? (
            <UserMessageBody text={message.content} />
          ) : (
            <AssistantMarkdown text={message.content} />
          )
        ) : null}

        {isUser && message.content ? (
          <div className="mt-1.5 flex items-center justify-end gap-2">
            {props.onRetry ? (
              <button
                type="button"
                className="text-primary-foreground/80 hover:text-primary-foreground inline-flex items-center gap-1 text-[11px] disabled:pointer-events-none disabled:opacity-50"
                disabled={props.retryDisabled}
                aria-label={props.retryLabel ?? "Retry"}
                onClick={() => props.onRetry?.(message.id)}
              >
                <RotateCcw className="size-3" />
                {props.retryLabel ?? "Retry"}
              </button>
            ) : null}
            {props.showCopy !== false ? (
              <CopyMessageButton text={userDisplayText || message.content} />
            ) : null}
          </div>
        ) : null}

        {props.children}

        {message.askUser ? (
          <AiAskUserCard
            askUser={message.askUser}
            hideActions={!hasPendingAskUser}
            disabled={props.askUserDisabled || props.thinkingActive}
            renderInput={props.renderAskUserInput}
            onAnswer={
              hasPendingAskUser && props.onAnswerAskUser
                ? (answer) => props.onAnswerAskUser?.(message.id, answer)
                : undefined
            }
            onSkip={
              hasPendingAskUser && props.onSkipAskUser
                ? () => props.onSkipAskUser?.(message.id)
                : undefined
            }
          />
        ) : null}

        {props.actions ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {props.actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
