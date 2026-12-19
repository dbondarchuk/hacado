/** Find the first image actually used by the homepage, in display order. */
export function templateCover(blocks: unknown, fallback: string): string {
  function find(value: unknown): string | undefined {
    if (Array.isArray(value)) {
      for (const item of value) {
        const image = find(item);
        if (image) return image;
      }

      return undefined;
    }

    if (!value || typeof value !== "object") return undefined;

    const object = value as Record<string, unknown>;
    if (typeof object.type === "string" && object.data) {
      const data = object.data as Record<string, unknown>;
      const style = data.style as Record<string, unknown> | undefined;
      const props = data.props as Record<string, unknown> | undefined;
      const backgrounds = style?.backgroundImage;
      if (Array.isArray(backgrounds)) {
        for (const entry of backgrounds) {
          const image = entry?.value;
          if (
            image?.type === "url" &&
            typeof image.value === "string" &&
            image.value
          ) {
            return image.value;
          }
        }
      }

      const videos = style?.backgroundVideo;
      if (Array.isArray(videos)) {
        for (const entry of videos) {
          const poster = entry?.value?.poster;
          if (typeof poster === "string" && poster) return poster;
        }
      }

      if (
        object.type === "Image" &&
        typeof props?.src === "string" &&
        props.src
      ) {
        return props.src;
      }

      return find(props);
    }

    for (const child of Object.values(object)) {
      const image = find(child);
      if (image) return image;
    }

    return undefined;
  }

  return find(blocks) ?? fallback;
}
