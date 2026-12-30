import { checkRateLimit } from "@hacado/ai-core";
import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import { bodyTextToMarkdown, markdownToBodyText } from "@hacado/rte/markdown";
import type {
  IAvoInsightMaterialProvider,
  InsightMaterialPreparationResult,
} from "@hacado/types/apps";
import {
  AIAgentDescriptor,
  AIAgentRunContext,
  AIAgentRunResult,
  ApiRequest,
  ApiResponse,
  AppAIToolDefinition,
  CommandSearchInput,
  ConnectedAppData,
  ConnectedAppRequestError,
  ConnectedAppStatusWithText,
  ConnectedAppUninstallResult,
  createAppProcessStream,
  DashboardNotification,
  IAIAgentProvider,
  IAIToolsProvider,
  IAvoActionProvider,
  ICommandSearchProvider,
  IConnectedApp,
  IConnectedAppProps,
  IDashboardNotifierApp,
  IPageSeoArgumentsProvider,
  isAppProcessStream,
  ISitemapItemsProvider,
  PageSeoArguments,
  SitemapUrlEntry,
} from "@hacado/types/apps";
import type {
  AppInsightMaterialDefinition,
  IAvoInsightProvider,
  InsightAsset,
} from "@hacado/types/avo-insights";
import { EventSource } from "@hacado/types/events";
import { Page } from "@hacado/types/pages";
import { SessionUser } from "@hacado/types/users";
import { parseJSON } from "@hacado/utils/fetch-with-json";
import { readHttpQuery } from "@hacado/utils/http-query";
import { hasPermission } from "@hacado/utils/permissions";
import { matchAppAdminRoute } from "../../../lib/admin-route";
import {
  parseAvoAction,
  rejectUnknownAvoAction,
} from "../../../lib/avo-action";
import { getBlogAiAction } from "../ai/actions";
import { runBlogAiGenerate } from "../ai/run";
import { BLOG_AI_TOOL_DEFINITIONS, executeBlogAiTool } from "../ai/tools";
import {
  ApproveBlogCommentAction,
  ApproveBlogCommentActionType,
  ApproveSelectedBlogCommentsAction,
  ApproveSelectedBlogCommentsActionType,
  BlogAiGenerateAction,
  BlogAiGenerateActionType,
  BlogConfiguration,
  blogConfigurationSchema,
  CheckBlogPostSlugUniqueAction,
  CheckBlogPostSlugUniqueActionType,
  createBlogCommentSchema,
  CreateBlogPostAction,
  CreateBlogPostActionType,
  DeleteBlogCommentAction,
  DeleteBlogCommentActionType,
  DeleteBlogPostAction,
  DeleteBlogPostActionType,
  DeleteSelectedBlogCommentsAction,
  DeleteSelectedBlogCommentsActionType,
  DeleteSelectedBlogPostsAction,
  DeleteSelectedBlogPostsActionType,
  GetBlogCommentsAction,
  GetBlogCommentsActionType,
  GetBlogPostAction,
  GetBlogPostActionType,
  GetBlogPostsAction,
  GetBlogPostsActionType,
  GetBlogTagsAction,
  GetBlogTagsActionType,
  getPublicBlogCommentsQuerySchema,
  PatchBlogPostAction,
  PatchBlogPostActionType,
  RejectBlogCommentAction,
  RejectBlogCommentActionType,
  RejectSelectedBlogCommentsAction,
  RejectSelectedBlogCommentsActionType,
  SetConfigurationActionType,
  UpdateBlogPostAction,
  UpdateBlogPostActionType,
} from "../models";
import * as adminSchemas from "../models/app";
import {
  BLOG_COMMENT_CREATED_EVENT_TYPE,
  BLOG_COMMENT_DELETED_EVENT_TYPE,
  BLOG_COMMENT_STATUS_CHANGED_EVENT_TYPE,
  BLOG_POST_CREATED_EVENT_TYPE,
  BLOG_POST_DELETED_EVENT_TYPE,
  BLOG_POST_UPDATED_EVENT_TYPE,
} from "../models/events";
import { normalizeBlogContent } from "../rich-content";
import {
  BlogAdminAllKeys,
  BlogAdminKeys,
  BlogAdminNamespace,
} from "../translations/types";
import {
  provideBlogPageSeoArguments,
  provideBlogPageSeoDemoArguments,
} from "./blog-page-seo-args";
import { expandBlogPlaceholderPageSitemapItems } from "./blog-sitemap";
import { blogInsightDetectors } from "./insight-detectors";
import { getBlogPendingCommentsBadges } from "./pending-comments-badge";
import {
  BLOG_COMMENTS_COLLECTION_NAME,
  BLOG_POSTS_COLLECTION_NAME,
  BlogRepositoryService,
} from "./repository-service";

const blogAdminRoutes = [
  {
    method: "GET",
    path: "posts",
    schema: adminSchemas.getBlogPostsActionSchema,
    action: adminSchemas.GetBlogPostsActionType,
    input: "query",
  },
  {
    method: "GET",
    path: "posts/:postId",
    schema: adminSchemas.getBlogPostActionSchema,
    action: adminSchemas.GetBlogPostActionType,
    input: "params",
  },
  {
    method: "GET",
    path: "posts/by-slug/:slug",
    schema: adminSchemas.getBlogPostActionSchema,
    action: adminSchemas.GetBlogPostActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "posts",
    schema: adminSchemas.createBlogPostActionSchema,
    action: adminSchemas.CreateBlogPostActionType,
    input: "post",
  },
  {
    method: "PUT",
    path: "posts/:postId",
    schema: adminSchemas.updateBlogPostActionSchema,
    action: adminSchemas.UpdateBlogPostActionType,
    input: "post",
  },
  {
    method: "PATCH",
    path: "posts/:postId",
    schema: adminSchemas.patchBlogPostActionSchema,
    action: adminSchemas.PatchBlogPostActionType,
    input: "post",
  },
  {
    method: "DELETE",
    path: "posts/:postId",
    schema: adminSchemas.deleteBlogPostActionSchema,
    action: adminSchemas.DeleteBlogPostActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "posts/bulk-deletions",
    schema: adminSchemas.deleteSelectedBlogPostsActionSchema,
    action: adminSchemas.DeleteSelectedBlogPostsActionType,
    input: "body",
  },
  {
    method: "GET",
    path: "posts/slug-availability",
    schema: adminSchemas.checkBlogPostSlugUniqueActionSchema,
    action: adminSchemas.CheckBlogPostSlugUniqueActionType,
    input: "flatQuery",
  },
  {
    method: "GET",
    path: "tags",
    schema: adminSchemas.getBlogTagsActionSchema,
    action: adminSchemas.GetBlogTagsActionType,
    input: "flatQuery",
  },
  {
    method: "PUT",
    path: "configuration",
    schema: adminSchemas.setConfigurationActionSchema,
    action: adminSchemas.SetConfigurationActionType,
    input: "configuration",
  },
  {
    method: "GET",
    path: "comments",
    schema: adminSchemas.getBlogCommentsActionSchema,
    action: adminSchemas.GetBlogCommentsActionType,
    input: "query",
  },
  {
    method: "PUT",
    path: "comments/:commentId/approval",
    schema: adminSchemas.approveBlogCommentActionSchema,
    action: adminSchemas.ApproveBlogCommentActionType,
    input: "params",
  },
  {
    method: "DELETE",
    path: "comments/:commentId/approval",
    schema: adminSchemas.rejectBlogCommentActionSchema,
    action: adminSchemas.RejectBlogCommentActionType,
    input: "params",
  },
  {
    method: "DELETE",
    path: "comments/:commentId",
    schema: adminSchemas.deleteBlogCommentActionSchema,
    action: adminSchemas.DeleteBlogCommentActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "comments/bulk-deletions",
    schema: adminSchemas.deleteSelectedBlogCommentsActionSchema,
    action: adminSchemas.DeleteSelectedBlogCommentsActionType,
    input: "body",
  },
  {
    method: "POST",
    path: "comments/bulk-approvals",
    schema: adminSchemas.approveSelectedBlogCommentsActionSchema,
    action: adminSchemas.ApproveSelectedBlogCommentsActionType,
    input: "body",
  },
  {
    method: "POST",
    path: "comments/bulk-rejections",
    schema: adminSchemas.rejectSelectedBlogCommentsActionSchema,
    action: adminSchemas.RejectSelectedBlogCommentsActionType,
    input: "body",
  },
  {
    method: "POST",
    path: "ai/generate",
    schema: adminSchemas.blogAiGenerateActionSchema,
    action: adminSchemas.BlogAiGenerateActionType,
    input: "body",
  },
] as const;

export class BlogConnectedApp
  implements
    IConnectedApp,
    ISitemapItemsProvider,
    IDashboardNotifierApp,
    IPageSeoArgumentsProvider,
    ICommandSearchProvider,
    IAIToolsProvider,
    IAIAgentProvider,
    IAvoActionProvider,
    IAvoInsightMaterialProvider,
    IAvoInsightProvider
{
  public getInsightDetectors(app: ConnectedAppData) {
    return blogInsightDetectors(app, this.props);
  }

  public getInsightMaterialAssets(
    app: ConnectedAppData,
  ): AppInsightMaterialDefinition[] {
    return [
      {
        asset: `app:${app._id}:post`,
        label: "app_blog_admin.insights.material",
        permissions: [{ resource: "page", action: "update" }],
      },
    ];
  }
  public async prepareInsightMaterial(
    app: ConnectedAppData,
    input: { asset: InsightAsset; brief: string; websiteUrl: string },
    ctx: AIAgentRunContext,
  ): Promise<InsightMaterialPreparationResult> {
    if (input.asset !== `app:${app._id}:post`) {
      throw new Error("Unsupported material");
    }

    const result = await this.runAgent(
      app,
      "create-post",
      { brief: input.brief, prepareOnly: true, persist: false },
      ctx,
    );

    if (result.status === "completed") {
      return {
        ...result,
        presentation: {
          kind: "markdown",
          title: String(
            (result.data?.post as Record<string, unknown>)?.title ?? "",
          ),
          markdown: bodyTextToMarkdown(
            normalizeBlogContent(
              (result.data?.post as Record<string, unknown>)?.content ??
                result.data?.contentMarkdown ??
                "",
            ),
          ),
        },
      };
    }

    return result;
  }
  public async saveInsightMaterial(
    app: ConnectedAppData,
    asset: InsightAsset,
    data: Record<string, unknown>,
  ) {
    if (asset !== `app:${app._id}:post`) {
      throw new Error("Unsupported material");
    }

    const { blogPostSchema } = await import("../models/blog-post");
    const postData = (data.post ?? {}) as Record<string, unknown>;
    const post = blogPostSchema.parse({
      ...postData,
      ...(postData.content != null || typeof data.contentMarkdown === "string"
        ? {
            content: normalizeBlogContent(
              postData.content ?? data.contentMarkdown,
            ),
          }
        : {}),
      isPublished: false,
    });

    const repo = new BlogRepositoryService(
      app._id,
      app.organizationId,
      this.props.getDbConnection,
      this.props.services,
    );

    if (!(await repo.checkBlogPostSlugUnique(post.slug))) {
      post.slug += "-" + Date.now().toString(36);
    }

    const saved = await repo.createBlogPost(post);
    return { id: saved._id, editHref: "/dashboard/blog/edit?id=" + saved._id };
  }

  protected readonly loggerFactory: LoggerFactory;

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "BlogConnectedApp",
      props.organizationId,
    );
  }

  public async getInitialNotifications(
    appData: ConnectedAppData,
    _memberId: string,
    _date?: Date,
  ): Promise<DashboardNotification[]> {
    const badges = await getBlogPendingCommentsBadges(
      appData._id,
      appData.organizationId,
      this.props.getDbConnection,
      this.props.services,
    );

    return [
      {
        type: "blog-pending-comments",
        badges,
      },
    ];
  }

  public getRequiredPermissionForAdminCall(
    _appData: ConnectedAppData,
    slug: string[],
    request: Request,
  ) {
    const type = matchAppAdminRoute(blogAdminRoutes, slug, request.method)
      ?.route.action;

    switch (type) {
      case SetConfigurationActionType:
        return { resource: "settings", action: "update" } as const;
      case GetBlogPostsActionType:
      case GetBlogPostActionType:
      case CreateBlogPostActionType:
      case UpdateBlogPostActionType:
      case PatchBlogPostActionType:
      case DeleteBlogPostActionType:
      case DeleteSelectedBlogPostsActionType:
      case GetBlogTagsActionType:
      case CheckBlogPostSlugUniqueActionType:
      case GetBlogCommentsActionType:
      case ApproveBlogCommentActionType:
      case RejectBlogCommentActionType:
      case DeleteBlogCommentActionType:
      case DeleteSelectedBlogCommentsActionType:
      case ApproveSelectedBlogCommentsActionType:
      case RejectSelectedBlogCommentsActionType:
      case BlogAiGenerateActionType:
        return { resource: "page", action: "update" } as const;
      default:
        return { resource: "app", action: "useCompany" } as const;
    }
  }

  public getRequiredPermissionForAvoAction(
    _appData: ConnectedAppData,
    action: string,
  ) {
    switch (action) {
      case CreateBlogPostActionType:
      case UpdateBlogPostActionType:
        return { resource: "page", action: "update" } as const;
      default:
        return { resource: "app", action: "useCompany" } as const;
    }
  }

  public async processAvoAction(
    appData: ConnectedAppData,
    action: string,
    payload: Record<string, unknown>,
    user: SessionUser,
    _source?: EventSource,
    request?: ApiRequest,
  ) {
    const schema =
      action === CreateBlogPostActionType
        ? adminSchemas.createBlogPostActionSchema
        : action === UpdateBlogPostActionType
          ? adminSchemas.updateBlogPostActionSchema
          : undefined;

    if (!schema) rejectUnknownAvoAction(action);

    const data = parseAvoAction(schema, payload, "invalid_blog_request");
    return this.runAdminOperation(
      appData,
      action,
      data,
      request ?? new Request("http://localhost"),
      user,
    );
  }

  public async processAdminCall(
    appData: ConnectedAppData,
    slug: string[],
    request: ApiRequest,
    user: SessionUser,
  ) {
    const match = matchAppAdminRoute(blogAdminRoutes, slug, request.method);
    if (!match) return undefined;

    const { route, params } = match;
    const id = params.postId ?? params.commentId;
    let input: unknown;
    if (route.input === "query" || route.input === "flatQuery") {
      const query = readHttpQuery(request, [
        "sort",
        "status",
        "postId",
        "range",
      ]);

      if (query.isPublished === "true") query.isPublished = true;
      if (query.isPublished === "false") query.isPublished = false;
      input = route.input === "query" ? { query } : query;
    } else if (route.input === "params") {
      input = {
        ...(id ? { id } : {}),
        ...(params.slug ? { slug: params.slug } : {}),
      };
    } else {
      const body: unknown = parseJSON(await request.text());
      if (route.input === "post") input = { ...(id ? { id } : {}), post: body };
      else if (route.input === "configuration") input = { configuration: body };
      else input = body;
    }

    const parsed = route.schema.safeParse(input);
    if (!parsed.success) {
      throw new ConnectedAppRequestError(
        "invalid_blog_request",
        { data: input },
        400,
        parsed.error.message,
      );
    }

    const result = await this.runAdminOperation(
      appData,
      route.action,
      parsed.data,
      request,
      user,
    );

    return isAppProcessStream(result) ? result : Response.json(result ?? null);
  }

  private async runAdminOperation(
    appData: ConnectedAppData,
    type: string,
    data: any,
    _apiRequest: ApiRequest,
    user: SessionUser,
  ) {
    const logger = this.loggerFactory("admin");
    logger.debug({ appId: appData._id }, "Processing blog request");
    const memberId = user?.memberId;
    switch (type) {
      case GetBlogPostsActionType:
        return this.processGetBlogPostsRequest(appData, data);
      case GetBlogPostActionType:
        return this.processGetBlogPostRequest(appData, data);
      case CreateBlogPostActionType:
        return this.processCreateBlogPostRequest(appData, data, memberId);
      case UpdateBlogPostActionType:
        return this.processUpdateBlogPostRequest(appData, data, memberId);
      case PatchBlogPostActionType:
        return this.processPatchBlogPostRequest(appData, data, memberId);
      case DeleteBlogPostActionType:
        return this.processDeleteBlogPostRequest(appData, data, memberId);
      case DeleteSelectedBlogPostsActionType:
        return this.processDeleteBlogPostsRequest(appData, data, memberId);
      case GetBlogTagsActionType:
        return this.processGetBlogTagsRequest(appData, data);
      case CheckBlogPostSlugUniqueActionType:
        return this.processCheckBlogPostSlugUniqueRequest(appData, data);
      case GetBlogCommentsActionType:
        return this.processGetBlogCommentsRequest(appData, data);
      case ApproveBlogCommentActionType:
        return this.processApproveBlogCommentRequest(appData, data, memberId);
      case RejectBlogCommentActionType:
        return this.processRejectBlogCommentRequest(appData, data, memberId);
      case DeleteBlogCommentActionType:
        return this.processDeleteBlogCommentRequest(appData, data, memberId);
      case DeleteSelectedBlogCommentsActionType:
        return this.processDeleteBlogCommentsRequest(appData, data, memberId);
      case ApproveSelectedBlogCommentsActionType:
        return this.processApproveBlogCommentsRequest(appData, data);
      case RejectSelectedBlogCommentsActionType:
        return this.processRejectBlogCommentsRequest(appData, data);
      case SetConfigurationActionType:
        return this.processSetConfigurationRequest(appData, data.configuration);
      case BlogAiGenerateActionType:
        return this.processBlogAiGenerateRequest(appData, data);
      default: {
        const _exhaustive = data;
        throw new ConnectedAppRequestError(
          "invalid_blog_request",
          { data: _exhaustive },
          400,
          "Unknown blog request type",
        );
      }
    }
  }

  public async unInstall(
    appData: ConnectedAppData,
  ): Promise<ConnectedAppUninstallResult> {
    const logger = this.loggerFactory("unInstall");
    logger.debug({ appId: appData._id }, "Uninstalling blog app");

    try {
      const db = await this.props.getDbConnection();
      const collection = db.collection(BLOG_POSTS_COLLECTION_NAME);
      await collection.deleteMany({
        appId: appData._id,
      });

      const count = await collection.countDocuments({});
      if (count === 0) {
        await db.dropCollection(BLOG_POSTS_COLLECTION_NAME);
      }

      const commentsCollection = db.collection(BLOG_COMMENTS_COLLECTION_NAME);
      await commentsCollection.deleteMany({ appId: appData._id });
      const commentsCount = await commentsCollection.countDocuments({});
      if (commentsCount === 0) {
        await db.dropCollection(BLOG_COMMENTS_COLLECTION_NAME);
      }

      logger.info({ appId: appData._id }, "Successfully uninstalled blog app");
      return { success: true, code: "ok" };
    } catch (error: any) {
      logger.error(
        { appId: appData._id, error: error?.message || error?.toString() },
        "Error uninstalling blog app",
      );

      throw error;
    }
  }

  public async install(appData: ConnectedAppData): Promise<void> {
    const logger = this.loggerFactory("install");
    logger.debug({ appId: appData._id }, "Installing blog app");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      await repositoryService.install();

      logger.debug({ appId: appData._id }, "Blog app installed successfully");
    } catch (error: any) {
      logger.error({ appId: appData._id, error }, "Error installing blog app");
      throw error;
    }
  }

  public async processAppCall(
    appData: ConnectedAppData<BlogConfiguration>,
    slug: string[],
    request: ApiRequest,
  ): Promise<ApiResponse> {
    if (slug.length === 1 && slug[0] === "comments") {
      if (request.method.toUpperCase() === "POST") {
        return this.processCreateBlogCommentAppCall(appData, request);
      }

      if (request.method.toUpperCase() === "GET") {
        return this.processGetBlogCommentsAppCall(appData, request);
      }
    }

    return Response.json(
      { success: false, error: "Unknown request" },
      { status: 404 },
    );
  }

  private getBlogConfiguration(
    appData: ConnectedAppData<BlogConfiguration>,
  ): BlogConfiguration {
    return blogConfigurationSchema.parse(appData.data ?? {});
  }

  private async processCreateBlogCommentAppCall(
    appData: ConnectedAppData<BlogConfiguration>,
    request: ApiRequest,
  ): Promise<ApiResponse> {
    const logger = this.loggerFactory("processCreateBlogCommentAppCall");
    const config = this.getBlogConfiguration(appData);

    if (!config.commentsEnabled) {
      return Response.json(
        { success: false, error: "comments_disabled" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = createBlogCommentSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { success: false, error: parsed.error.message },
        { status: 400 },
      );
    }

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const post = await repositoryService.getBlogPost(parsed.data.postId);
    if (!post?.isPublished) {
      return Response.json(
        { success: false, error: "post_not_found" },
        { status: 404 },
      );
    }

    const status = config.commentsPremoderation ? "pending" : "approved";
    const comment = await repositoryService.createComment(parsed.data, status);

    const source =
      await this.props.services.connectedAppsService.attachPublicEventContext(
        { actor: "visitor", actorName: comment.authorName },
        request,
      );

    await this.emitBlogEvent(
      BLOG_COMMENT_CREATED_EVENT_TYPE,
      {
        appId: appData._id,
        status,
        comment: {
          _id: comment._id,
          postId: comment.postId,
          authorName: comment.authorName,
          authorEmail: comment.authorEmail,
          body: comment.body,
        },
        post: {
          _id: post._id,
          title: post.title,
          slug: post.slug,
        },
      },
      source,
    );

    logger.info({ postId: parsed.data.postId, status }, "Blog comment created");

    return Response.json({
      success: true,
      pending: status === "pending",
    });
  }

  private async processGetBlogCommentsAppCall(
    appData: ConnectedAppData<BlogConfiguration>,
    request: ApiRequest,
  ): Promise<ApiResponse> {
    const config = this.getBlogConfiguration(appData);

    if (!config.commentsEnabled) {
      return Response.json({ success: true, items: [], total: 0 });
    }

    const url = new URL(request.url);
    const parsed = getPublicBlogCommentsQuerySchema.safeParse({
      postId: url.searchParams.get("postId"),
      sort: url.searchParams.get("sort") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return Response.json(
        { success: false, error: parsed.error.message },
        { status: 400 },
      );
    }

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.getApprovedComments(parsed.data);

    return Response.json({
      success: true,
      items: result.items,
      total: result.total,
    });
  }

  protected getRepositoryService(appId: string, organizationId: string) {
    return new BlogRepositoryService(
      appId,
      organizationId,
      this.props.getDbConnection,
      this.props.services,
    );
  }

  public async searchCommand(
    appData: ConnectedAppData,
    input: CommandSearchInput,
  ) {
    if (!hasPermission(input.user, "page", "update")) return [];

    const type = input.type;
    if (
      type &&
      type !== "blog" &&
      type !== "blog-posts" &&
      type !== "blog-comments"
    ) {
      return [];
    }

    const wantPosts = type !== "blog-comments";
    const wantComments = type !== "blog-posts";
    const repository = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const [posts, comments] = await Promise.all([
      wantPosts
        ? repository.getBlogPosts({
            search: input.query,
            limit: input.limit,
            offset: 0,
          })
        : Promise.resolve({ items: [] }),
      wantComments
        ? repository.getBlogComments({
            search: input.query,
            limit: input.limit,
            offset: 0,
          })
        : Promise.resolve({ items: [] }),
    ]);

    const groups = [];

    if (posts.items.length > 0) {
      groups.push({
        id: `${appData._id}:blog-posts`,
        labelKey: "app_blog_admin.app.pages.main.title",
        listHref: `/dashboard/blog?search=${encodeURIComponent(input.query)}`,
        items: posts.items.map((post) => ({
          id: post._id,
          title: post.title,
          subtitle: post.slug,
          href: `/dashboard/blog/edit?id=${post._id}`,
        })),
      });
    }

    if (comments.items.length > 0) {
      groups.push({
        id: `${appData._id}:blog-comments`,
        labelKey: "app_blog_admin.app.pages.comments.title",
        listHref: `/dashboard/blog/comments?search=${encodeURIComponent(input.query)}`,
        items: comments.items.map((comment) => ({
          id: comment._id,
          title: clip(comment.body) || comment.authorName,
          subtitle: comment.authorName,
          href: `/dashboard/blog/comments?postId=${comment.postId}`,
        })),
      });
    }

    return groups;
  }

  private adminEventSource(memberId?: string): EventSource {
    return memberId
      ? { actor: "member", actorId: memberId }
      : { actor: "member" };
  }

  private async emitBlogEvent(
    type: string,
    payload: unknown,
    source: EventSource,
  ) {
    const logger = this.loggerFactory("emitBlogEvent");
    try {
      logger.debug({ type, source }, "Emitting blog event");
      await this.props.services.eventService.emit(type, payload, source);
      logger.debug({ type, source }, "Blog event emitted");
    } catch (error: unknown) {
      logger.error(
        {
          type,
          source,
          error: error instanceof Error ? error.message : String(error),
        },
        "Failed to emit blog event",
      );
    }
  }

  /**
   * @appApi
   * summary: List blog posts
   * action: GetBlogPostsActionType
   * route: posts
   * httpMethod: get
   * request: getBlogPostsActionSchema
   * response: BlogPostListResponse
   */
  private async processGetBlogPostsRequest(
    appData: ConnectedAppData,
    data: GetBlogPostsAction,
  ) {
    const logger = this.loggerFactory("processGetBlogPostsRequest");
    logger.debug({ appId: appData._id }, "Processing get blog posts request");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const result = await repositoryService.getBlogPosts(data.query);

      logger.debug({ appId: appData._id }, "Successfully retrieved blog posts");
      return result;
    } catch (error: any) {
      logger.error(
        { appId: appData._id, error },
        "Error retrieving blog posts",
      );

      throw error;
    }
  }

  /**
   * @appApi
   * summary: Get a blog post
   * action: GetBlogPostActionType
   * route: posts/{postId}
   * httpMethod: get
   * request: getBlogPostActionSchema
   * response: BlogPostResponse
   */
  /**
   * @appApi
   * summary: Get a blog post by slug
   * action: GetBlogPostActionType
   * route: posts/by-slug/{slug}
   * httpMethod: get
   * request: getBlogPostActionSchema
   * response: BlogPostResponse
   * operationId: get-blog-post-by-slug
   */
  private async processGetBlogPostRequest(
    appData: ConnectedAppData,
    data: GetBlogPostAction,
  ) {
    const logger = this.loggerFactory("processGetBlogPostRequest");
    logger.debug({ appId: appData._id }, "Processing get blog post request");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const result = await repositoryService.getBlogPost(data.id, data.slug);

      logger.debug({ appId: appData._id }, "Successfully retrieved blog post");
      return result;
    } catch (error: any) {
      logger.error({ appId: appData._id, error }, "Error retrieving blog post");
      throw error;
    }
  }

  /**
   * @appApi
   * summary: Create a blog post
   * action: CreateBlogPostActionType
   * route: posts
   * httpMethod: post
   * bodyField: post
   * request: createBlogPostActionSchema
   * response: BlogPost
   */
  private async processCreateBlogPostRequest(
    appData: ConnectedAppData,
    data: CreateBlogPostAction,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processCreateBlogPostRequest");
    logger.debug({ appId: appData._id }, "Processing create blog post request");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const isUnique = await repositoryService.checkBlogPostSlugUnique(
        data.post.slug,
      );

      if (!isUnique) {
        throw new ConnectedAppRequestError(
          "blog_post_slug_not_unique",
          { slug: data.post.slug },
          400,
          "Blog post slug not unique",
        );
      }

      const result = await repositoryService.createBlogPost(data.post);

      await this.emitBlogEvent(
        BLOG_POST_CREATED_EVENT_TYPE,
        {
          post: {
            _id: result._id,
            title: result.title,
            slug: result.slug,
          },
        },
        this.adminEventSource(memberId),
      );

      logger.debug({ appId: appData._id }, "Successfully created blog post");
      return result;
    } catch (error: any) {
      logger.error({ appId: appData._id, error }, "Error creating blog post");
      throw error;
    }
  }

  /**
   * @appApi
   * summary: Update a blog post
   * action: UpdateBlogPostActionType
   * route: posts/{postId}
   * httpMethod: put
   * bodyField: post
   * request: updateBlogPostActionSchema
   * response: BlogPostResponse
   */
  private async processUpdateBlogPostRequest(
    appData: ConnectedAppData,
    data: UpdateBlogPostAction,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processUpdateBlogPostRequest");
    logger.debug({ appId: appData._id }, "Processing update blog post request");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const isUnique = await repositoryService.checkBlogPostSlugUnique(
        data.post.slug,
        data.id,
      );

      if (!isUnique) {
        throw new ConnectedAppRequestError(
          "blog_post_slug_not_unique",
          { slug: data.post.slug },
          400,
          "Blog post slug not unique",
        );
      }

      const result = await repositoryService.updateBlogPost(data.id, data.post);

      if (result) {
        await this.emitBlogEvent(
          BLOG_POST_UPDATED_EVENT_TYPE,
          {
            post: {
              _id: result._id,
              title: result.title,
              slug: result.slug,
            },
          },
          this.adminEventSource(memberId),
        );
      }

      logger.debug({ appId: appData._id }, "Successfully updated blog post");
      return result;
    } catch (error: any) {
      logger.error({ appId: appData._id, error }, "Error updating blog post");
      throw error;
    }
  }

  /**
   * @appApi
   * summary: Partially update a blog post
   * action: PatchBlogPostActionType
   * route: posts/{postId}
   * httpMethod: patch
   * bodyField: post
   * request: patchBlogPostActionSchema
   * response: BlogPostResponse
   */
  private async processPatchBlogPostRequest(
    appData: ConnectedAppData,
    data: PatchBlogPostAction,
    memberId?: string,
  ) {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    if (
      data.post.slug !== undefined &&
      !(await repositoryService.checkBlogPostSlugUnique(
        data.post.slug,
        data.id,
      ))
    ) {
      throw new ConnectedAppRequestError(
        "blog_post_slug_not_unique",
        { slug: data.post.slug },
        400,
        "Blog post slug not unique",
      );
    }

    const result = await repositoryService.patchBlogPost(data.id, data.post);
    if (result) {
      await this.emitBlogEvent(
        BLOG_POST_UPDATED_EVENT_TYPE,
        { post: { _id: result._id, title: result.title, slug: result.slug } },
        this.adminEventSource(memberId),
      );
    }

    return result;
  }

  /**
   * @appApi
   * summary: Delete a blog post
   * action: DeleteBlogPostActionType
   * route: posts/{postId}
   * httpMethod: delete
   * request: deleteBlogPostActionSchema
   * response: boolean
   */
  private async processDeleteBlogPostRequest(
    appData: ConnectedAppData,
    data: DeleteBlogPostAction,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processDeleteBlogPostRequest");
    logger.debug({ appId: appData._id }, "Processing delete blog post request");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const result = await repositoryService.deleteBlogPost(data.id);
      if (!result) {
        throw new ConnectedAppRequestError(
          "blog_post_not_found",
          { id: data.id },
          404,
          "Blog post not found",
        );
      }

      await this.emitBlogEvent(
        BLOG_POST_DELETED_EVENT_TYPE,
        { postId: data.id },
        this.adminEventSource(memberId),
      );

      logger.debug({ appId: appData._id }, "Successfully deleted blog post");
      return result;
    } catch (error: any) {
      logger.error({ appId: appData._id, error }, "Error deleting blog post");
      throw error;
    }
  }

  /**
   * @appApi
   * summary: Delete selected posts
   * action: DeleteSelectedBlogPostsActionType
   * route: posts/bulk-deletions
   * httpMethod: post
   * request: deleteSelectedBlogPostsActionSchema
   * response: boolean
   */
  private async processDeleteBlogPostsRequest(
    appData: ConnectedAppData,
    data: DeleteSelectedBlogPostsAction,
    memberId?: string,
  ) {
    const logger = this.loggerFactory("processDeleteBlogPostsRequest");
    logger.debug(
      { appId: appData._id },
      "Processing delete blog posts request",
    );

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const result = await repositoryService.deleteBlogPosts(data.ids);

      const source = this.adminEventSource(memberId);
      for (const postId of data.ids) {
        await this.emitBlogEvent(
          BLOG_POST_DELETED_EVENT_TYPE,
          { postId },
          source,
        );
      }

      logger.debug({ appId: appData._id }, "Successfully deleted blog posts");
      return result;
    } catch (error: any) {
      logger.error({ appId: appData._id, error }, "Error deleting blog posts");
      throw error;
    }
  }

  /**
   * @appApi
   * summary: List blog tags
   * action: GetBlogTagsActionType
   * route: tags
   * httpMethod: get
   * request: getBlogTagsActionSchema
   * response: BlogTagListResponse
   */
  private async processGetBlogTagsRequest(
    appData: ConnectedAppData,
    data: GetBlogTagsAction,
  ) {
    const logger = this.loggerFactory("processGetBlogTagsRequest");
    logger.debug({ appId: appData._id }, "Processing get blog tags request");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const result = await repositoryService.getBlogTags(
        data.sortBy,
        data.sortOrder,
      );

      logger.debug({ appId: appData._id }, "Successfully retrieved blog tags");
      return result;
    } catch (error: any) {
      logger.error({ appId: appData._id, error }, "Error retrieving blog tags");
      throw error;
    }
  }

  /**
   * @appApi
   * summary: Check post slug availability
   * action: CheckBlogPostSlugUniqueActionType
   * route: posts/slug-availability
   * httpMethod: get
   * request: checkBlogPostSlugUniqueActionSchema
   * response: boolean
   */
  private async processCheckBlogPostSlugUniqueRequest(
    appData: ConnectedAppData,
    data: CheckBlogPostSlugUniqueAction,
  ) {
    const logger = this.loggerFactory("processCheckBlogPostSlugUniqueRequest");
    logger.debug(
      { appId: appData._id, slug: data.slug, id: data.id },
      "Processing check blog post slug uniqueness request",
    );

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const result = await repositoryService.checkBlogPostSlugUnique(
        data.slug,
        data.id,
      );

      logger.debug(
        { appId: appData._id, slug: data.slug, id: data.id, result },
        "Successfully checked blog post slug uniqueness",
      );

      return result;
    } catch (error: any) {
      logger.error(
        { appId: appData._id, slug: data.slug, error },
        "Error checking blog post slug uniqueness",
      );

      throw error;
    }
  }

  /**
   * @appApi
   * summary: List blog comments
   * action: GetBlogCommentsActionType
   * route: comments
   * httpMethod: get
   * request: getBlogCommentsActionSchema
   * response: BlogCommentListResponse
   */
  private async processGetBlogCommentsRequest(
    appData: ConnectedAppData,
    data: GetBlogCommentsAction,
  ) {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    return repositoryService.getBlogComments(data.query);
  }

  /**
   * @appApi
   * summary: Approve a comment
   * action: ApproveBlogCommentActionType
   * route: comments/{commentId}/approval
   * httpMethod: put
   * request: approveBlogCommentActionSchema
   * response: BlogComment
   */
  private async processApproveBlogCommentRequest(
    appData: ConnectedAppData,
    data: ApproveBlogCommentAction,
    memberId?: string,
  ) {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.updateCommentStatus(
      data.id,
      "approved",
    );

    if (!result) {
      throw new ConnectedAppRequestError(
        "blog_comment_not_found",
        { id: data.id },
        404,
        "Blog comment not found",
      );
    }

    await this.emitBlogEvent(
      BLOG_COMMENT_STATUS_CHANGED_EVENT_TYPE,
      {
        appId: appData._id,
        comment: {
          _id: result._id,
          postId: result.postId,
          authorName: result.authorName,
        },
        status: "approved",
      },
      this.adminEventSource(memberId),
    );

    return result;
  }

  /**
   * @appApi
   * summary: Reject a comment
   * action: RejectBlogCommentActionType
   * route: comments/{commentId}/approval
   * httpMethod: delete
   * request: rejectBlogCommentActionSchema
   * response: BlogComment
   */
  private async processRejectBlogCommentRequest(
    appData: ConnectedAppData,
    data: RejectBlogCommentAction,
    memberId?: string,
  ) {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.updateCommentStatus(
      data.id,
      "rejected",
    );

    if (!result) {
      throw new ConnectedAppRequestError(
        "blog_comment_not_found",
        { id: data.id },
        404,
        "Blog comment not found",
      );
    }

    await this.emitBlogEvent(
      BLOG_COMMENT_STATUS_CHANGED_EVENT_TYPE,
      {
        appId: appData._id,
        comment: {
          _id: result._id,
          postId: result.postId,
          authorName: result.authorName,
        },
        status: "rejected",
      },
      this.adminEventSource(memberId),
    );

    return result;
  }

  /**
   * @appApi
   * summary: Delete a comment
   * action: DeleteBlogCommentActionType
   * route: comments/{commentId}
   * httpMethod: delete
   * request: deleteBlogCommentActionSchema
   * response: BlogComment
   */
  private async processDeleteBlogCommentRequest(
    appData: ConnectedAppData,
    data: DeleteBlogCommentAction,
    memberId?: string,
  ) {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.deleteComment(data.id);
    if (!result) {
      throw new ConnectedAppRequestError(
        "blog_comment_not_found",
        { id: data.id },
        404,
        "Blog comment not found",
      );
    }

    await this.emitBlogEvent(
      BLOG_COMMENT_DELETED_EVENT_TYPE,
      {
        appId: appData._id,
        commentId: result._id,
        postId: result.postId,
      },
      this.adminEventSource(memberId),
    );

    return result;
  }

  /**
   * @appApi
   * summary: Delete selected comments
   * action: DeleteSelectedBlogCommentsActionType
   * route: comments/bulk-deletions
   * httpMethod: post
   * request: deleteSelectedBlogCommentsActionSchema
   * response: boolean
   */
  private async processDeleteBlogCommentsRequest(
    appData: ConnectedAppData,
    data: DeleteSelectedBlogCommentsAction,
    memberId?: string,
  ) {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const comments = await repositoryService.getBlogCommentsByIds(data.ids);
    const result = await repositoryService.deleteComments(data.ids);

    const source = this.adminEventSource(memberId);
    for (const comment of comments) {
      await this.emitBlogEvent(
        BLOG_COMMENT_DELETED_EVENT_TYPE,
        {
          appId: appData._id,
          commentId: comment._id,
          postId: comment.postId,
        },
        source,
      );
    }

    return result;
  }

  /**
   * @appApi
   * summary: Approve selected comments
   * action: ApproveSelectedBlogCommentsActionType
   * route: comments/bulk-approvals
   * httpMethod: post
   * request: approveSelectedBlogCommentsActionSchema
   * response: number
   */
  private async processApproveBlogCommentsRequest(
    appData: ConnectedAppData,
    data: ApproveSelectedBlogCommentsAction,
  ) {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.updateCommentsStatus(
      data.ids,
      "approved",
    );

    await this.publishPendingCommentsBadge(appData);
    return result;
  }

  /**
   * @appApi
   * summary: Reject selected comments
   * action: RejectSelectedBlogCommentsActionType
   * route: comments/bulk-rejections
   * httpMethod: post
   * request: rejectSelectedBlogCommentsActionSchema
   * response: number
   */
  private async processRejectBlogCommentsRequest(
    appData: ConnectedAppData,
    data: RejectSelectedBlogCommentsAction,
  ) {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.updateCommentsStatus(
      data.ids,
      "rejected",
    );

    await this.publishPendingCommentsBadge(appData);
    return result;
  }

  private async publishPendingCommentsBadge(appData: ConnectedAppData) {
    const badges = await getBlogPendingCommentsBadges(
      appData._id,
      appData.organizationId,
      this.props.getDbConnection,
      this.props.services,
    );

    await this.props.services.dashboardNotificationsService.publishNotification(
      {
        type: "blog-pending-comments",
        badges,
      },
    );
  }

  /**
   * @appApi
   * summary: Generate blog content
   * action: BlogAiGenerateActionType
   * route: ai/generate
   * httpMethod: post
   * request: blogAiGenerateActionSchema
   * response: BlogAiRunResult
   */
  private processBlogAiGenerateRequest(
    appData: ConnectedAppData,
    data: BlogAiGenerateAction,
  ) {
    const logger = this.loggerFactory("processBlogAiGenerateRequest");
    logger.debug(
      { appId: appData._id, actionId: data.actionId },
      "Processing blog AI generate request",
    );

    const rate = checkRateLimit({
      key: `blog-ai:${appData.organizationId}`,
      limit: Number(process.env.AI_RATE_LIMIT ?? 30),
      windowMs: Number(process.env.AI_RATE_WINDOW_MS ?? 60_000),
    });

    if (!rate.allowed) {
      throw new ConnectedAppRequestError(
        "blog_ai_rate_limited",
        { resetAt: rate.resetAt },
        429,
        "Blog AI rate limit exceeded",
      );
    }

    const action = getBlogAiAction(data.actionId);
    if (!action) {
      throw new ConnectedAppRequestError(
        "blog_ai_unknown_action",
        { actionId: data.actionId },
        400,
        "Unknown blog AI action",
      );
    }

    const instruction =
      data.instruction?.trim() ||
      (action.id === "custom_instruction" ? "" : action.message);

    if (!instruction) {
      throw new ConnectedAppRequestError(
        "blog_ai_instruction_required",
        {},
        400,
        "Instruction is required",
      );
    }

    return createAppProcessStream(async ({ emit, signal }) => {
      try {
        const result = await runBlogAiGenerate({
          appData,
          services: this.props.services,
          actionId: action.id,
          instruction,
          postId: data.postId,
          draft: {
            title: data.title,
            slug: data.slug,
            tags: data.tags,
            content: data.content
              ? normalizeBlogContent(data.content)
              : undefined,
            contentText: data.contentText,
            publicationDate: data.publicationDate,
            isPublished: data.isPublished,
            featuredImage: data.featuredImage,
          },
          signal,
          emit,
        });

        logger.debug(
          {
            appId: appData._id,
            actionId: data.actionId,
            status: result.status,
          },
          "Blog AI generate finished",
        );

        return result;
      } catch (error: any) {
        if (
          (error instanceof DOMException && error.name === "AbortError") ||
          (error instanceof Error && error.name === "AbortError") ||
          signal.aborted
        ) {
          throw error;
        }

        logger.error(
          { appId: appData._id, error: error?.message || error?.toString() },
          "Blog AI generate failed",
        );

        if (error instanceof ConnectedAppRequestError) {
          throw error;
        }

        throw new ConnectedAppRequestError(
          "blog_ai_generate_failed",
          {},
          500,
          error?.message || "Failed to generate blog AI proposal",
        );
      }
    });
  }

  public async listAITools(
    _appData: ConnectedAppData,
  ): Promise<AppAIToolDefinition[]> {
    return BLOG_AI_TOOL_DEFINITIONS;
  }

  public async executeAITool(
    appData: ConnectedAppData,
    name: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    return executeBlogAiTool(name, args, {
      appData,
      repositoryService,
    });
  }

  public async listAgents(
    _appData: ConnectedAppData,
  ): Promise<AIAgentDescriptor[]> {
    return [
      {
        id: "create-post",
        label: "Create or update blog post",
        description: [
          "Draft and save a full blog post (title, slug, tags, body).",
          "Omit id to create. Pass id (from blog search/get tools) to rewrite an existing post.",
          "For small field patches prefer propose_update_blog_post.",
          "Returns an edit link after save.",
        ].join(" "),
        auth: {
          requiredPermission: { resource: "page", action: "update" },
        },
        inputSchema: {
          type: "object",
          properties: {
            brief: { type: "string" },
            id: {
              type: "string",
              description: "Existing blog post id to update. Omit to create.",
            },
            title: { type: "string" },
            slug: { type: "string" },
          },
          required: ["brief"],
        },
      },
    ];
  }

  public async runAgent(
    appData: ConnectedAppData,
    agentId: string,
    input: Record<string, unknown>,
    ctx?: AIAgentRunContext,
  ): Promise<AIAgentRunResult> {
    if (agentId !== "create-post") {
      return { status: "error", message: `Unknown blog agent: ${agentId}` };
    }

    const brief = typeof input.brief === "string" ? input.brief.trim() : "";

    if (!brief) {
      return { status: "error", message: "brief is required" };
    }

    const existingId = typeof input.id === "string" ? input.id.trim() : "";
    const titleHint = typeof input.title === "string" ? input.title.trim() : "";
    const slugHint = typeof input.slug === "string" ? input.slug.trim() : "";

    const signal = ctx?.signal ?? new AbortController().signal;
    const emit =
      ctx?.onEvent ??
      ((_event: string, _data: unknown) => {
        /* no-op */
      });

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    try {
      const existing = existingId
        ? await repositoryService.getBlogPost(existingId)
        : null;

      if (existingId && !existing) {
        return {
          status: "error",
          message: `Blog post not found: ${existingId}`,
        };
      }

      const draft = existing
        ? {
            title: titleHint || existing.title,
            slug: slugHint || existing.slug,
            tags: existing.tags,
            content: normalizeBlogContent(existing.content),
            publicationDate: existing.publicationDate,
            isPublished: existing.isPublished,
            featuredImage: existing.featuredImage,
          }
        : {
            ...(titleHint ? { title: titleHint } : {}),
            ...(slugHint ? { slug: slugHint } : {}),
            isPublished: true,
            publicationDate: new Date(),
          };

      const generate = await runBlogAiGenerate({
        appData,
        services: this.props.services,
        actionId: existing ? "custom_instruction" : "generate_post",
        instruction: brief,
        draft,
        postId: existing?._id,
        signal,
        emit,
      });

      if (generate.status === "waiting_for_user") {
        return {
          status: "waiting_for_user",
          askUser: generate.askUser,
          text: generate.text,
        };
      }

      const proposal = generate.proposal;

      const title =
        proposal.title?.trim() || draft.title || titleHint || "Untitled post";

      const slug =
        proposal.slug?.trim() ||
        draft.slug ||
        slugHint ||
        title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 80) ||
        `post-${Date.now()}`;

      const memberId = ctx?.memberId?.trim() || "";

      const unique = await repositoryService.checkBlogPostSlugUnique(
        slug,
        existing?._id,
      );

      const finalSlug = unique ? slug : `${slug}-${Date.now().toString(36)}`;

      const content =
        proposal.content != null
          ? normalizeBlogContent(proposal.content)
          : proposal.contentMarkdown != null
            ? markdownToBodyText(proposal.contentMarkdown)
            : (existing?.content ?? []);

      const postPayload = {
        title,
        slug: finalSlug,
        content,
        isPublished: proposal.isPublished ?? draft.isPublished ?? true,
        publicationDate: proposal.publicationDate
          ? new Date(proposal.publicationDate)
          : draft.publicationDate instanceof Date
            ? draft.publicationDate
            : new Date(),
        tags: proposal.tags ?? draft.tags,
        featuredImage: draft.featuredImage,
        author: existing?.author
          ? existing.author
          : memberId
            ? { type: "member" as const, memberId }
            : { type: "custom" as const, name: "Author" },
      };

      if (input.prepareOnly === true) {
        return {
          status: "completed",
          title,
          summary: proposal.summary,
          data: {
            post: { ...postPayload, isPublished: false },
            contentMarkdown:
              proposal.contentMarkdown ?? bodyTextToMarkdown(content),
          },
        };
      }

      if (existing) {
        const updated = await repositoryService.updateBlogPost(
          existing._id,
          postPayload,
        );

        if (!updated) {
          return {
            status: "error",
            message: `Failed to update blog post: ${existing._id}`,
          };
        }

        return {
          status: "completed",
          id: updated._id,
          title: updated.title,
          editHref: `/dashboard/blog/edit?id=${updated._id}`,
          summary: proposal.summary,
          data: { slug: updated.slug },
        };
      }

      const created = await repositoryService.createBlogPost(postPayload);

      return {
        status: "completed",
        id: created._id,
        title: created.title,
        editHref: `/dashboard/blog/edit?id=${created._id}`,
        summary: proposal.summary,
        data: { slug: created.slug },
      };
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof Error ? error.message : "Failed to save blog post",
      };
    }
  }

  /**
   * @appApi
   * summary: Update blog configuration
   * action: SetConfigurationActionType
   * route: configuration
   * httpMethod: put
   * request: setConfigurationActionSchema
   * response: BlogConfigurationResponse
   * bodyField: configuration
   */
  private async processSetConfigurationRequest(
    appData: ConnectedAppData,
    data: BlogConfiguration,
  ): Promise<ConnectedAppStatusWithText<BlogAdminNamespace, BlogAdminKeys>> {
    const logger = this.loggerFactory("processSetConfigurationRequest");
    logger.debug(
      { appId: appData._id },
      "Processing set configuration request",
    );

    try {
      // Validate configuration
      const validatedConfig = blogConfigurationSchema.parse(data);

      logger.debug(
        { appId: appData._id },
        "Configuration validated successfully, installing blog app...",
      );

      await this.install(appData);

      const status: ConnectedAppStatusWithText<
        BlogAdminNamespace,
        BlogAdminKeys
      > = {
        status: "connected",
        statusText:
          "app_blog_admin.statusText.successfully_set_up" satisfies BlogAdminAllKeys,
      };

      this.props.update({
        data: validatedConfig,
        ...status,
      });

      logger.info(
        { appId: appData._id, status: status.status },
        "Successfully configured blog",
      );

      return status;
    } catch (error: any) {
      logger.error(
        { appId: appData._id, error },
        "Error processing blog configuration",
      );

      this.props.update({
        status: "failed",
        statusText:
          "app_blog_admin.statusText.error_processing_configuration" satisfies BlogAdminAllKeys,
      });

      throw error;
    }
  }

  public async expandPlaceholderPageSitemapItems(
    appData: ConnectedAppData,
    websiteUrl: string,
    page: Page,
  ): Promise<SitemapUrlEntry[] | undefined> {
    return expandBlogPlaceholderPageSitemapItems(
      this.props,
      websiteUrl,
      page,
      appData,
    );
  }

  public async providePageSeoDemoArguments(
    appData: ConnectedAppData,
  ): Promise<PageSeoArguments | undefined> {
    return provideBlogPageSeoDemoArguments(appData);
  }

  public async providePageSeoArguments(
    appData: ConnectedAppData,
    page: Page,
    params: Record<string, string>,
  ): Promise<PageSeoArguments | undefined> {
    return provideBlogPageSeoArguments(this.props, page, params, appData);
  }
}

function clip(value: string | undefined, max = 80) {
  if (!value) return undefined;

  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= max) return trimmed;

  return `${trimmed.slice(0, max - 1)}…`;
}
