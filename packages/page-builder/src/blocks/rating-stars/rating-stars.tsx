import { cn } from "@hacado/ui/cn";
import { Icon } from "@hacado/ui/icon";
import { HTMLAttributes } from "react";
import { resolveRatingStars, starFill } from "./resolve";
import { RatingStarsProps } from "./schema";

type RatingStarsViewProps = Pick<RatingStarsProps, "props"> &
  HTMLAttributes<HTMLSpanElement> & {
    className?: string;
    starClassName: string;
  };

function StarGlyph({
  fill,
  starClassName,
  emptyClassName,
}: {
  fill: number;
  starClassName: string;
  emptyClassName: string;
}) {
  if (fill <= 0) {
    return <Icon name="star" className={cn(starClassName, emptyClassName)} />;
  }

  if (fill >= 1) {
    return <Icon name="star" className={starClassName} />;
  }

  return (
    <span className="relative inline-block">
      <Icon name="star" className={cn(starClassName, emptyClassName)} />
      <span
        className="absolute inset-0 overflow-hidden"
        style={{ width: `${fill * 100}%` }}
      >
        <Icon name="star" className={starClassName} />
      </span>
    </span>
  );
}

export function RatingStarsView({
  props,
  className,
  starClassName,
  ...rest
}: RatingStarsViewProps) {
  const { rating, totalStars, starCount } = resolveRatingStars(props ?? {});
  const emptyClassName = `${starClassName}-empty`;

  return (
    <span
      role="img"
      aria-label={`${rating} / ${totalStars}`}
      className={cn("inline-flex items-center gap-0.5", className)}
      {...rest}
    >
      <style>{`.${starClassName}-empty{fill:none!important}`}</style>
      {Array.from({ length: starCount }, (_, index) => (
        <StarGlyph
          key={index}
          fill={starFill(index, rating)}
          starClassName={starClassName}
          emptyClassName={emptyClassName}
        />
      ))}
    </span>
  );
}
