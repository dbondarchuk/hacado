import { EditorDocumentBlocksDictionary } from "@hacado/builder/types";
import {
  BlogBlocksDefaultMetadata,
  BlogEditorsDefinition,
} from "./schema.definition";

import {
  ArrowRight,
  Calendar,
  Clock,
  FileText,
  Heading,
  MessageSquare,
  SquareSquare,
  User,
} from "lucide-react";

import { BlogBlocksAllowedInFooter, BlogBlocksSchema } from "./block-schemas";
import { BlogCommentAuthorConfiguration } from "./comment-author/configuration";
import { BlogCommentAuthorEditor } from "./comment-author/editor";

import { BlogCommentBodyConfiguration } from "./comment-body/configuration";
import { BlogCommentBodyEditor } from "./comment-body/editor";

import { BlogCommentContainerConfiguration } from "./comment-container/configuration";
import { BlogCommentContainerEditor } from "./comment-container/editor";

import { BlogCommentDateConfiguration } from "./comment-date/configuration";
import { BlogCommentDateEditor } from "./comment-date/editor";

import { BlogCommentNavigationButtonConfiguration } from "./comment-navigation-button/configuration";
import { BlogCommentNavigationButtonEditor } from "./comment-navigation-button/editor";

import { BlogCommentsContainerConfiguration } from "./comments-container/configuration";
import { BlogCommentsContainerEditor } from "./comments-container/editor";

import { BlogPostAuthorConfiguration } from "./post-author/configuration";
import { BlogPostAuthorEditor } from "./post-author/editor";

import { BlogPostCommentCountConfiguration } from "./post-comment-count/configuration";
import { BlogPostCommentCountEditor } from "./post-comment-count/editor";

import { BlogPostCommentFormConfiguration } from "./post-comment-form/configuration";
import { BlogPostCommentFormEditor } from "./post-comment-form/editor";

import { BlogPostContainerConfiguration } from "./post-container/configuration";
import { BlogPostContainerEditor } from "./post-container/editor";

import { BlogPostContainerToolbar } from "./post-container/toolbar";
import { BlogPostContentConfiguration } from "./post-content/configuration";
import { BlogPostContentEditor } from "./post-content/editor";

import { BlogPostNavigationButtonConfiguration } from "./post-navigation-button/configuration";
import { BlogPostNavigationButtonEditor } from "./post-navigation-button/editor";

import { BlogPostNavigationButtonToolbar } from "./post-navigation-button/toolbar";
import { BlogPostPublishDateConfiguration } from "./post-publish-date/configuration";
import { BlogPostPublishDateEditor } from "./post-publish-date/editor";

import { BlogPostReadTimeConfiguration } from "./post-read-time/configuration";
import { BlogPostReadTimeEditor } from "./post-read-time/editor";

import { BlogPostTagConfiguration } from "./post-tag/configuration";
import { BlogPostTagEditor } from "./post-tag/editor";

import { BlogPostTitleConfiguration } from "./post-title/configuration";
import { BlogPostTitleEditor } from "./post-title/editor";

import { BlogPostsContainerConfiguration } from "./posts-container/configuration";
import { BlogPostsContainerEditor } from "./posts-container/editor";

import { BlogPostsContainerToolbar } from "./posts-container/toolbar";
import { BlogTextToolbar } from "./text-toolbar";

export { BlogBlocksAllowedInFooter, BlogBlocksSchema };

export const BlogEditors: EditorDocumentBlocksDictionary<
  typeof BlogBlocksSchema
> = {
  BlogPostContainer: {
    ...BlogEditorsDefinition.BlogPostContainer,
    icon: <FileText />,
    Configuration: BlogPostContainerConfiguration,
    Editor: BlogPostContainerEditor,
    Toolbar: BlogPostContainerToolbar,
  },
  BlogPostTitle: {
    ...BlogEditorsDefinition.BlogPostTitle,
    icon: <Heading />,
    Configuration: BlogPostTitleConfiguration,
    Editor: BlogPostTitleEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogPostContent: {
    ...BlogEditorsDefinition.BlogPostContent,
    icon: <FileText />,
    Configuration: BlogPostContentConfiguration,
    Editor: BlogPostContentEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogPostTag: {
    ...BlogEditorsDefinition.BlogPostTag,
    icon: <SquareSquare />,
    Configuration: BlogPostTagConfiguration,
    Editor: BlogPostTagEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogPostPublishDate: {
    ...BlogEditorsDefinition.BlogPostPublishDate,
    icon: <Calendar />,
    Configuration: BlogPostPublishDateConfiguration,
    Editor: BlogPostPublishDateEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogPostReadTime: {
    ...BlogEditorsDefinition.BlogPostReadTime,
    icon: <Clock />,
    Configuration: BlogPostReadTimeConfiguration,
    Editor: BlogPostReadTimeEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogPostAuthor: {
    ...BlogEditorsDefinition.BlogPostAuthor,
    icon: <User />,
    Configuration: BlogPostAuthorConfiguration,
    Editor: BlogPostAuthorEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogPostsContainer: {
    ...BlogEditorsDefinition.BlogPostsContainer,
    icon: <FileText />,
    Configuration: BlogPostsContainerConfiguration,
    Editor: BlogPostsContainerEditor,
    Toolbar: BlogPostsContainerToolbar,
  },
  BlogPostNavigationButton: {
    ...BlogEditorsDefinition.BlogPostNavigationButton,
    icon: <ArrowRight />,
    Configuration: BlogPostNavigationButtonConfiguration,
    Editor: BlogPostNavigationButtonEditor,
    Toolbar: BlogPostNavigationButtonToolbar,
  },
  BlogPostCommentCount: {
    ...BlogEditorsDefinition.BlogPostCommentCount,
    icon: <MessageSquare />,
    Configuration: BlogPostCommentCountConfiguration,
    Editor: BlogPostCommentCountEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogCommentsContainer: {
    ...BlogEditorsDefinition.BlogCommentsContainer,
    icon: <MessageSquare />,
    Configuration: BlogCommentsContainerConfiguration,
    Editor: BlogCommentsContainerEditor,
  },
  BlogCommentContainer: {
    ...BlogEditorsDefinition.BlogCommentContainer,
    icon: <MessageSquare />,
    Configuration: BlogCommentContainerConfiguration,
    Editor: BlogCommentContainerEditor,
  },
  BlogCommentAuthor: {
    ...BlogEditorsDefinition.BlogCommentAuthor,
    icon: <User />,
    Configuration: BlogCommentAuthorConfiguration,
    Editor: BlogCommentAuthorEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogCommentDate: {
    ...BlogEditorsDefinition.BlogCommentDate,
    icon: <Calendar />,
    Configuration: BlogCommentDateConfiguration,
    Editor: BlogCommentDateEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogCommentBody: {
    ...BlogEditorsDefinition.BlogCommentBody,
    icon: <MessageSquare />,
    Configuration: BlogCommentBodyConfiguration,
    Editor: BlogCommentBodyEditor,
    Toolbar: BlogTextToolbar,
  },
  BlogCommentNavigationButton: {
    ...BlogEditorsDefinition.BlogCommentNavigationButton,
    icon: <ArrowRight />,
    Configuration: BlogCommentNavigationButtonConfiguration,
    Editor: BlogCommentNavigationButtonEditor,
  },
  BlogPostCommentForm: {
    ...BlogEditorsDefinition.BlogPostCommentForm,
    icon: <MessageSquare />,
    Configuration: BlogPostCommentFormConfiguration,
    Editor: BlogPostCommentFormEditor,
  },
};

type BlogBlocksType = {
  [K in keyof typeof BlogBlocksSchema]: {
    schema: (typeof BlogBlocksSchema)[K];
    editor: (typeof BlogEditors)[K];
    allowedInFooter: (typeof BlogBlocksAllowedInFooter)[K];
    defaultMetadata: (appName: string, appId: string) => Record<string, any>;
  };
};

export const BlogBlocks = Object.fromEntries(
  Object.entries(BlogBlocksSchema).map(([key, schema]) => [
    key,
    {
      schema,
      editor: BlogEditors[key as keyof typeof BlogBlocksSchema],
      allowedInFooter:
        BlogBlocksAllowedInFooter[key as keyof typeof BlogBlocksSchema],
      defaultMetadata: BlogBlocksDefaultMetadata,
    },
  ]),
) as BlogBlocksType;
