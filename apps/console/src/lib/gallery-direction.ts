type GalleryLayout = "grid" | "masonry" | "carousel";

/** A stable creative direction for new pages; revisions keep their existing layout. */
export function galleryDirection(
  prospectId: string,
  page: "home" | "booking",
  imageCount: number,
): GalleryLayout | undefined {
  if (imageCount < 2) return undefined;

  const layouts: GalleryLayout[] =
    imageCount >= 4 ? ["grid", "masonry", "carousel"] : ["grid", "carousel"];

  let hash = 2166136261;
  for (const character of prospectId) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }

  return layouts[
    ((hash >>> 0) + (page === "booking" ? 1 : 0)) % layouts.length
  ];
}

export function galleryDirectionPrompt(layout: GalleryLayout): string {
  const directions: Record<GalleryLayout, string> = {
    grid: "Use a responsive regular GridContainer of Image blocks with consistent crops.",
    masonry:
      "Use a responsive masonry layout: a grid of vertical Container columns containing Image blocks with varied heights, so the images form staggered columns. Use one column on mobile, two on small screens, and three on wider screens.",
    carousel:
      "Use a horizontal Carousel of Image blocks with previous/next navigation, one image per view on mobile and multiple images on wider screens. Keep autoplay disabled.",
  };

  return `For this new page's gallery, prefer this creative direction: ${directions[layout]} Wrap the gallery in a Lightbox so images open at full size. Use getBlockSchemas and getStyleSchema for the necessary blocks and responsive styles. If a specific additional instruction asks for a different gallery layout, follow that instruction instead. Do not add a gallery unless it fits the page.`;
}
