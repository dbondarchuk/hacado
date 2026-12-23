import { blogContentToPlainText } from "../../ai/corpus";

export const countWords = (text: string): number => {
  if (!text) return 0;

  return text.split(/\s+/).filter(Boolean).length;
};

export const calculateReadingTimeMinutes = (
  content: unknown,
  wordsPerMinute: number,
): number => {
  const wordCount = countWords(blogContentToPlainText(content));
  if (wordCount === 0) return 1;

  return Math.max(1, Math.ceil(wordCount / wordsPerMinute));
};
