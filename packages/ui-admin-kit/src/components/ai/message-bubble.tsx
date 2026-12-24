"use client";

import { useI18n } from "@hacado/i18n/client";
import type { AskUserInput } from "@hacado/types/ai";
import { ImagePreview } from "@hacado/ui-admin/image-preview";
import { cn } from "@hacado/ui/cn";
import { useTimeZone } from "@hacado/ui/context";
import { Markdown } from "@hacado/ui/markdown";
import {
  TooltipResponsive,
  TooltipResponsiveContent,
  TooltipResponsiveTrigger,
} from "@hacado/ui/tooltip-responsive";
import { formatElapsed } from "@hacado/ui/utils";
import { Check, Copy, Hash, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AiAskUserCard } from "./ask-user-card";
import { isExternalChatLink } from "./external-chat-link";
import { finalizeMessageSegments } from "./finalize-message-segments";
import {
  formatUserFacingAiAnswer,
  parseUserFacingAiAnswer,
} from "./format-ask-user-answer";
import { AiThinkingSteps } from "./thinking-steps";
import type { AiChatMessage } from "./types";

function AssistantMarkdown(props: {
  text: string;
  className?: string;
  openExternalLinksInNewTab?: boolean;
}) {
  const [pageUrl, setPageUrl] = useState<string>();
  useEffect(() => {
    if (props.openExternalLinksInNewTab) setPageUrl(window.location.href);
  }, [props.openExternalLinksInNewTab]);

  return (
    <Markdown
      markdown={props.text}
      components={
        props.openExternalLinksInNewTab
          ? {
              a: ({ node: _node, href, ...anchor }) => {
                const external = isExternalChatLink(href, pageUrl);
                return (
                  <a
                    {...anchor}
                    href={href}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noopener noreferrer" : undefined}
                  />
                );
              },
            }
          : undefined
      }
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

function CopyMessageButton(props: {
  text: string;
  className?: string;
  label?: string;
}) {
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
      className={cn(
        "text-primary-foreground hover:text-primary-foreground/80 inline-flex size-5 items-center justify-center rounded-sm transition-colors",
        props.className,
      )}
      aria-label={copied ? t("ai.copied") : t("ai.copy")}
      onClick={() => {
        void navigator.clipboard.writeText(props.text).then(() => {
          setCopied(true);
        });
      }}
    >
      {props.label ? (
        <span className="break-all text-left">{props.label}</span>
      ) : null}
      {copied ? (
        <Check className="size-3 shrink-0" />
      ) : (
        <Copy className="size-3 shrink-0" />
      )}
    </button>
  );
}

function MessageIdTooltip(props: { id: string }) {
  const t = useI18n("admin");
  return (
    <TooltipResponsive>
      <TooltipResponsiveTrigger>
        <button
          type="button"
          className={cn(
            "inline-flex size-5 items-center justify-center rounded-sm",
            "text-primary-foreground/60 hover:text-primary-foreground",
          )}
          aria-label={t("avo.requestFailure.messageId", {
            id: props.id,
          })}
        >
          <Hash className="size-3" />
        </button>
      </TooltipResponsiveTrigger>
      <TooltipResponsiveContent side="top" className="z-[120]">
        <div className="flex items-center gap-2">
          <span className="select-all break-all text-xs">
            {t("avo.requestFailure.messageId", { id: props.id })}
          </span>
          <CopyMessageButton
            text={props.id}
            className="shrink-0 text-inherit hover:text-inherit"
          />
        </div>
      </TooltipResponsiveContent>
    </TooltipResponsive>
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
  openExternalLinksInNewTab?: boolean;
}) {
  const { message } = props;
  const t = useI18n("admin");
  const tUi = useI18n("ui");
  const timeZone = useTimeZone();
  const isUser = message.role === "user";
  const userDisplayText = useMemo(
    () =>
      isUser && message.content
        ? formatUserFacingAiAnswer(message.content, timeZone)
        : message.content,
    [isUser, message.content, timeZone],
  );

  const segments =
    !isUser && !props.thinkingActive
      ? finalizeMessageSegments(message.segments, message.content)
      : message.segments;

  const elapsedLabel = props.thinkingActive
    ? props.elapsedLabel
    : message.durationMs !== undefined
      ? formatElapsed(message.durationMs, tUi)
      : undefined;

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
          elapsedLabel={elapsedLabel}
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
                      props.thinkingActive
                        ? isLast
                          ? elapsedLabel
                          : undefined
                        : segments!
                              .slice(index + 1)
                              .some((entry) => entry.type === "steps")
                          ? undefined
                          : elapsedLabel
                    }
                  />
                );
              }

              if (segment.type === "media") {
                return (
                  <div key={`media-${index}`} className="flex flex-wrap gap-2">
                    {segment.items.map((item) => (
                      <div
                        key={item.storageKey}
                        className="border-border bg-muted/30 block w-36 overflow-hidden rounded-lg border"
                      >
                        <ImagePreview
                          src={item.url}
                          alt={t(item.labelKey as Parameters<typeof t>[0])}
                          className="h-24 w-full object-cover object-top"
                        />
                        <span className="text-muted-foreground block px-2 py-1 text-[11px]">
                          {t(item.labelKey as Parameters<typeof t>[0])}
                        </span>
                      </div>
                    ))}
                  </div>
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
                  openExternalLinksInNewTab={props.openExternalLinksInNewTab}
                  className={
                    isLatestText
                      ? "text-foreground"
                      : "text-muted-foreground/80"
                  }
                />
              );
            })}
            {props.thinkingActive &&
            segments![segments!.length - 1]?.type !== "steps" ? (
              <AiThinkingSteps steps={[]} active elapsedLabel={elapsedLabel} />
            ) : null}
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
                <AssistantMarkdown
                  text={message.content}
                  openExternalLinksInNewTab={props.openExternalLinksInNewTab}
                />
              )
            ) : null}
          </div>
        ) : props.thinkingActive ? null : message.content ? (
          isUser ? (
            <UserMessageBody text={message.content} />
          ) : (
            <AssistantMarkdown
              text={message.content}
              openExternalLinksInNewTab={props.openExternalLinksInNewTab}
            />
          )
        ) : null}

        {isUser && message.content ? (
          <div className="mt-1.5 flex items-center justify-end gap-2">
            <MessageIdTooltip id={message.id} />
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
        {message.deliveryFailed ? (
          <p role="status" className="mt-1 text-xs">
            {t("avo.requestFailure.sendFailed")}
          </p>
        ) : null}
        {isUser
          ? message.segments
              ?.flatMap((segment) =>
                segment.type === "media" ? segment.items : [],
              )
              .map((item) => (
                <ImagePreview
                  key={item.storageKey}
                  src={item.url}
                  alt={t(item.labelKey)}
                  className="mt-2 h-24 w-32 rounded border object-cover"
                />
              ))
          : null}

        {message.requestError ? (
          <div role="alert" className="text-destructive mt-2 text-xs">
            <p>{t("avo.requestFailure.message")}</p>
            {message.requestError !== "unknown" ? (
              <p>{t(`avo.requestFailure.${message.requestError}`)}</p>
            ) : null}
            <p>{t("avo.requestFailure.contactSupport", { id: message.id })}</p>
          </div>
        ) : null}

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
        {!isUser ? (
          <div className="mt-1 flex justify-end">
            <CopyMessageButton
              text={message.id}
              label={t("avo.requestFailure.messageId", { id: message.id })}
              className="h-auto w-auto gap-1.5 text-[10px] text-muted-foreground/60 hover:text-muted-foreground"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
