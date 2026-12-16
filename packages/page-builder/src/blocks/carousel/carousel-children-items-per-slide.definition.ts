import * as z from "zod";

export const CarouselChildrenItemsPerSlideSchema = z.coerce
  .number<number>()
  .min(1)
  .max(12)
  .int();

export const carouselChildrenItemsPerSlideStyle = {
  name: "carouselChildrenItemsPerSlide",
  label:
    "builder.pageBuilder.blocks.carousel.styles.carouselChildrenItemsPerSlide",
  category: "layout",
  schema: CarouselChildrenItemsPerSlideSchema,
  selector: ".carousel-item",
} as const;
