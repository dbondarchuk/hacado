export type InstagramAppData = {
  /** Instagram professional account ID used in Graph API paths. */
  userId?: string;
  username?: string;
  /** Client business portfolio ID from Unified Login (for token management). */
  clientBusinessId?: string;
};

export type InstagramMediaTypeApi = "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";

export type InstagramApiChild = {
  id: string;
  media_type: "IMAGE" | "VIDEO";
  media_url?: string;
  thumbnail_url?: string;
};

export type InstagramApiMedia = {
  id: string;
  caption?: string;
  media_type: InstagramMediaTypeApi;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  like_count?: number;
  children?: {
    data?: InstagramApiChild[];
  };
};

export type InstagramFlatMedia = {
  id: string;
  type: "photo" | "video";
  mediaUrl: string;
  posterUrl?: string;
  caption: string;
  permalink?: string;
  timestamp?: string;
  likes?: number;
  /** 0-based index within a carousel; 0 for non-carousel posts. */
  slideIndex: number;
  parentId: string;
  /** True when this item is one slide from a CAROUSEL_ALBUM (slides mode). */
  isCarouselSlide?: boolean;
  /** A video shown as its cover image (`videoDisplay: "poster"`); `type` is "photo". */
  fromVideo?: boolean;
};

export type InstagramVideoDisplay = "video" | "poster";
