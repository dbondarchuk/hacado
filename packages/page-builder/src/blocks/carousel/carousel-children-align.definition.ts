import * as z from "zod";

export const carouselChildrenAlignKeys = [
  "left",
  "center",
  "right",
  "justify",
] as const;

export const CarouselChildrenAlignSchema = z.enum(carouselChildrenAlignKeys);

export const carouselChildrenAlignStyle = {
  name: "carouselChildrenAlign",
  label: "builder.pageBuilder.blocks.carousel.styles.carouselChildrenAlign",
  category: "layout",
  schema: CarouselChildrenAlignSchema,
} as const;
