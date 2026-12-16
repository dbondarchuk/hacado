import { getAllStylesWithAdditionalStyles } from "@hacado/page-builder-base/style";
import { carouselChildrenAlignStyle } from "./carousel-children-align";
import { carouselChildrenItemsPerSlideStyle } from "./carousel-children-items-per-slide";

export const styles = getAllStylesWithAdditionalStyles({
  carouselChildrenItemsPerSlide: carouselChildrenItemsPerSlideStyle,
  carouselChildrenAlign: carouselChildrenAlignStyle,
});
