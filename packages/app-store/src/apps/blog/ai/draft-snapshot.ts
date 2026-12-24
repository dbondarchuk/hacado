/** A new post's untouched default date is regenerated on refresh. */
export function blogDraftSnapshot<T extends { publicationDate?: unknown }>(
  postId: string | undefined,
  draft: T,
  publicationDateDirty: boolean,
) {
  const defaultPublicationDate = !postId && !publicationDateDirty;
  return {
    postId: postId ?? null,
    defaultPublicationDate,
    draft: {
      ...draft,
      publicationDate: defaultPublicationDate ? null : draft.publicationDate,
    },
  };
}
