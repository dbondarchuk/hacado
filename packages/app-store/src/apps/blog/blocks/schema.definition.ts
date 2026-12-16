import type { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import { AllKeys } from "@hacado/i18n";
import { BlogAdminKeys, BlogAdminNamespace } from "../translations/types";
import { BlogCommentAuthorPropsDefaults } from "./comment-author/schema";
import { BlogCommentBodyPropsDefaults } from "./comment-body/schema";
import { BlogCommentContainerPropsDefaults } from "./comment-container/schema";
import { BlogCommentDatePropsDefaults } from "./comment-date/schema";
import { BlogCommentNavigationButtonPropsDefaults } from "./comment-navigation-button/schema";
import { BlogCommentsContainerPropsDefaults } from "./comments-container/schema";
import { BlogPostAuthorPropsDefaults } from "./post-author/schema";
import { BlogPostCommentCountPropsDefaults } from "./post-comment-count/schema";
import { BlogPostCommentFormPropsDefaults } from "./post-comment-form/schema";
import { BlogPostContainerPropsDefaults } from "./post-container/schema";
import { BlogPostContentPropsDefaults } from "./post-content/schema";
import { BlogPostNavigationButtonPropsDefaults } from "./post-navigation-button/schema";
import { BlogPostPublishDatePropsDefaults } from "./post-publish-date/schema";
import { BlogPostReadTimePropsDefaults } from "./post-read-time/schema";
import { BlogPostTagPropsDefaults } from "./post-tag/schema";
import { BlogPostTitlePropsDefaults } from "./post-title/schema";
import { BlogPostsContainerPropsDefaults } from "./posts-container/schema";

export const BlogEditorsDefinition = {
  BlogPostContainer: {
    displayName:
      "app_blog_admin.block.postContainer.displayName" satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogPostContainerPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["container", "post-provider"],
    tags: ["container", "blog", "post-container"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostTitle: {
    displayName: "app_blog_admin.block.postTitle.displayName" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    defaultValue: BlogPostTitlePropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["inline", "blog-post-title"],
    tags: ["blog", "blog-post-title"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostContent: {
    displayName: "app_blog_admin.block.postContent.displayName" as any,
    defaultValue: BlogPostContentPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["block", "blog-post-content"],
    tags: ["blog", "blog-post-content"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostTag: {
    displayName: "app_blog_admin.block.postTag.displayName" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    defaultValue: BlogPostTagPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["inline", "blog-post-tag", "link"],
    tags: ["blog", "blog-post-tag", "link"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostPublishDate: {
    displayName:
      "app_blog_admin.block.postPublishDate.displayName" satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogPostPublishDatePropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["inline", "blog-post-publish-date"],
    tags: ["blog", "blog-post-publish-date"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostReadTime: {
    displayName:
      "app_blog_admin.block.postReadTime.displayName" satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogPostReadTimePropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["inline", "blog-post-read-time"],
    tags: ["blog", "blog-post-read-time"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostAuthor: {
    displayName:
      "app_blog_admin.block.postAuthor.displayName" satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogPostAuthorPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["inline", "blog-post-author"],
    tags: ["blog", "blog-post-author"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostsContainer: {
    displayName:
      "app_blog_admin.block.postsContainer.displayName" satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogPostsContainerPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["container", "blog-posts-provider"],
    tags: ["container", "blog", "blog-posts-container"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostNavigationButton: {
    displayName:
      "app_blog_admin.block.postNavigationButton.displayName" satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogPostNavigationButtonPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["button", "action", "link", "blog-post-navigation-button"],
    tags: ["blog", "blog-post-navigation-button"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostCommentCount: {
    displayName:
      "app_blog_admin.block.postCommentCount.displayName" satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogPostCommentCountPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["inline", "blog-post-comment-count"],
    tags: ["blog", "blog-post-comment-count"],
    allowedBuilderTypes: ["page"],
  },
  BlogCommentsContainer: {
    displayName:
      "app_blog_admin.block.commentsContainer.displayName" as any satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogCommentsContainerPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["container", "blog-comments-provider"],
    tags: ["container", "blog", "blog-comments-container"],
    allowedBuilderTypes: ["page"],
  },
  BlogCommentContainer: {
    displayName:
      "app_blog_admin.block.commentContainer.displayName" as any satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogCommentContainerPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["container"],
    tags: ["blog", "blog-comment-container"],
    allowedBuilderTypes: ["page"],
  },
  BlogCommentAuthor: {
    displayName:
      "app_blog_admin.block.commentAuthor.displayName" as any satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogCommentAuthorPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["inline", "blog-comment-author"],
    tags: ["blog", "blog-comment-author"],
    allowedBuilderTypes: ["page"],
  },
  BlogCommentDate: {
    displayName:
      "app_blog_admin.block.commentDate.displayName" as any satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogCommentDatePropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["inline", "blog-comment-date"],
    tags: ["blog", "blog-comment-date"],
    allowedBuilderTypes: ["page"],
  },
  BlogCommentBody: {
    displayName:
      "app_blog_admin.block.commentBody.displayName" as any satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogCommentBodyPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["block", "blog-comment-body"],
    tags: ["blog", "blog-comment-body"],
    allowedBuilderTypes: ["page"],
  },
  BlogCommentNavigationButton: {
    displayName:
      "app_blog_admin.block.commentNavigationButton.displayName" as any satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogCommentNavigationButtonPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["button", "action", "blog-comment-navigation-button"],
    tags: ["blog", "blog-comment-navigation-button"],
    allowedBuilderTypes: ["page"],
  },
  BlogPostCommentForm: {
    displayName:
      "app_blog_admin.block.postCommentForm.displayName" satisfies AllKeys<
        BlogAdminNamespace,
        BlogAdminKeys
      >,
    defaultValue: BlogPostCommentFormPropsDefaults,
    category: "app_blog_admin.block.category.blog" satisfies AllKeys<
      BlogAdminNamespace,
      BlogAdminKeys
    >,
    capabilities: ["block", "blog-post-comment-form"],
    tags: ["blog", "blog-post-comment-form"],
    allowedBuilderTypes: ["page"],
  },
} satisfies Record<string, Partial<EditorDocumentBlocksDictionary[string]>>;

export const BlogBlocksDefaultMetadata = (
  appName: string,
  appId: string,
): Record<string, any> => ({
  blogAppId: appId,
});
