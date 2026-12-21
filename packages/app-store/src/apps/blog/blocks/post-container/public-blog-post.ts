import type { BlogPost } from "../../models/blog-post";

/** Only published posts may be passed to public page blocks. */
export function publicBlogPost(
  post: BlogPost | null | undefined,
): BlogPost | null {
  return post?.isPublished === true ? post : null;
}
