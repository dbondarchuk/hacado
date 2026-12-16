import { ReaderChildren } from "@hacado/builder/reader";
import {
  BlockStyle,
  generateClassName,
} from "@hacado/page-builder-base/reader";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@hacado/ui/carousel";
import { cn } from "@hacado/ui/cn";
import { CarouselReaderProps } from "./schema";
import { styles } from "./styles";

export const CarouselReader = ({
  style,
  props,
  block,
  ...rest
}: CarouselReaderProps) => {
  const children = props?.children ?? [];
  const className = generateClassName();
  const base = block.base;

  return (
    <>
      <BlockStyle name={className} styleDefinitions={styles} styles={style} />
      <Carousel
        opts={{
          loop: !!props.loop,
          align: props.align === "center" ? "center" : "start",
          startIndex: props.startIndex ?? 0,
        }}
        scale={!!props.scale}
        orientation={props.orientation ?? undefined}
        autoPlay={props.autoPlay ? props.autoPlay * 1000 : undefined}
        id={base?.id}
        className="w-full"
      >
        <CarouselContent className={cn(className, base?.className)}>
          <ReaderChildren
            children={children}
            rest={rest}
            childWrapper={({ children: slide }) => (
              <CarouselItem className="carousel-item pl-4">
                {slide}
              </CarouselItem>
            )}
          />
        </CarouselContent>
        {props.navigation && (
          <>
            <CarouselPrevious className="left-0" />
            <CarouselNext className="right-0" />
          </>
        )}
      </Carousel>
    </>
  );
};
