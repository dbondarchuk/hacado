export const MAX_STARS = 10;
export const DEFAULT_TOTAL_STARS = 5;
export const DEFAULT_RATING = 5;

export function parseStarCount(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value.trim());

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return fallback;
}

export function resolveRatingStars(props: {
  totalStars?: number | string | null;
  rating?: number | string | null;
  showUnfilledStars?: boolean | null;
}) {
  const totalStars = Math.min(
    MAX_STARS,
    Math.max(
      1,
      Math.round(parseStarCount(props.totalStars, DEFAULT_TOTAL_STARS)),
    ),
  );

  const rating = Math.min(
    totalStars,
    Math.max(0, parseStarCount(props.rating, DEFAULT_RATING)),
  );

  const showUnfilledStars = props.showUnfilledStars !== false;
  const starCount = showUnfilledStars ? totalStars : Math.ceil(rating);

  return { totalStars, rating, showUnfilledStars, starCount };
}

export function starFill(index: number, rating: number): number {
  return Math.max(0, Math.min(1, rating - index));
}
