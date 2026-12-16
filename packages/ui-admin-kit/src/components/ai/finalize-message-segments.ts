import type { AiChatStreamSegment } from "./types";

export function finalizeMessageSegments(
  segments: AiChatStreamSegment[] | undefined,
  summary: string,
): AiChatStreamSegment[] | undefined {
  if (!segments?.length || !summary.trim()) return segments;

  const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
  const texts = segments
    .filter((segment) => segment.type === "text")
    .map((segment) => segment.text);

  const normalized = normalize(summary);
  if (
    texts.some((text) => normalize(text) === normalized) ||
    normalize(texts.join(" ")) === normalized
  ) {
    return segments;
  }

  const streamed = texts.join("").trim();
  const tail =
    streamed && summary.trim().startsWith(streamed)
      ? summary.trim().slice(streamed.length).trim()
      : summary.trim();

  return tail ? [...segments, { type: "text", text: tail }] : segments;
}
