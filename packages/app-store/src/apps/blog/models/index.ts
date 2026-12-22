import type { ConnectedAppStatusWithText } from "@hacado/types/apps";
import type { WithTotal } from "@hacado/types/database";
import type { BlogCommentListItem } from "./blog-comment";

export * from "./app";
export * from "./blog-comment";
export * from "./blog-context";
export * from "./blog-post";

export type { BlogAiRunResult } from "../ai/run";
export type BlogTagListResponse = Array<{ tag: string; count: number }>;
export type BlogCommentListResponse = WithTotal<BlogCommentListItem>;
export type BlogConfigurationResponse = ConnectedAppStatusWithText;
