import type { EventSource } from "@hacado/types/events";
import { Page, PageUpdateModel } from "@hacado/types/pages";
import { IEventService, IOrganizationService } from "@hacado/types/services";
import type { Redis } from "ioredis";
import { PageRouteEntry, PagesService } from "./pages.service";

export class CachedPagesService extends PagesService {
  private static readonly REDIS_KEY_PREFIX = "org:pages:routes:";
  private static readonly REDIS_TTL_SECONDS = 60 * 60 * 24; // 24 hours

  public constructor(
    organizationId: string,
    eventService: IEventService,
    organizationService: IOrganizationService,
    protected readonly redisClient: Redis,
  ) {
    super(organizationId, eventService, organizationService);
  }

  private getRedisKey(): string {
    return `${CachedPagesService.REDIS_KEY_PREFIX}${this.organizationId}`;
  }

  private getGenerationKey(): string {
    return `${this.getRedisKey()}:generation`;
  }

  private async getFromRedisCache(): Promise<PageRouteEntry[] | null> {
    const logger = this.loggerFactory("getFromRedisCache");
    logger.debug("Getting page route table from Redis");

    try {
      const value = await this.redisClient.get(this.getRedisKey());
      if (value === null) {
        return null;
      }

      const entries = JSON.parse(value) as PageRouteEntry[];
      logger.debug(
        { count: entries.length },
        "Page route table retrieved from Redis",
      );

      return entries;
    } catch (error) {
      logger.warn({ error }, "Redis lookup failed");
      return null;
    }
  }

  private async writeRedisCache(
    entries: PageRouteEntry[],
    generation: string,
  ): Promise<void> {
    const logger = this.loggerFactory("writeRedisCache");
    logger.debug({ count: entries.length }, "Writing page route table cache");

    try {
      await this.redisClient.eval(
        `if (redis.call('get', KEYS[2]) or '0') == ARGV[1] then
          return redis.call('setex', KEYS[1], ARGV[2], ARGV[3])
        end
        return nil`,
        2,
        this.getRedisKey(),
        this.getGenerationKey(),
        generation,
        CachedPagesService.REDIS_TTL_SECONDS,
        JSON.stringify(entries),
      );

      logger.debug({ count: entries.length }, "Page route table cache written");
    } catch (error) {
      logger.warn({ error }, "Failed to write page route table cache");
    }
  }

  public async invalidateRouteCache(): Promise<void> {
    const logger = this.loggerFactory("invalidateRouteCache");
    logger.debug("Invalidating page route table cache");

    try {
      await this.redisClient.eval(
        `redis.call('incr', KEYS[2])
        redis.call('expire', KEYS[2], ARGV[1])
        return redis.call('del', KEYS[1])`,
        2,
        this.getRedisKey(),
        this.getGenerationKey(),
        CachedPagesService.REDIS_TTL_SECONDS * 2,
      );

      logger.debug("Page route table cache invalidated");
    } catch (error) {
      logger.warn({ error }, "Failed to invalidate page route table cache");
    }
  }

  protected async fetchPageRouteEntries(): Promise<PageRouteEntry[]> {
    const logger = this.loggerFactory("fetchPageRouteEntries");
    const cached = await this.getFromRedisCache();

    if (cached !== null && cached.length > 0) {
      logger.debug({ count: cached.length }, "Page route table cache hit");
      return cached;
    }

    logger.debug("Page route table cache miss");
    let generation: string | null = null;
    try {
      generation = (await this.redisClient.get(this.getGenerationKey())) ?? "0";
    } catch (error) {
      logger.warn({ error }, "Failed to read page route cache generation");
    }

    const entries = await super.fetchPageRouteEntries();
    logger.debug(
      { count: entries.length },
      "Page route entries fetched from database",
    );

    // Empty route tables can precede setup and must not hide pages created later.
    if (entries.length > 0 && generation !== null) {
      await this.writeRedisCache(entries, generation);
    }

    return entries;
  }

  public async createPage(
    page: PageUpdateModel,
    source: EventSource,
  ): Promise<Page> {
    const logger = this.loggerFactory("createPage");
    let created: Page;
    try {
      created = await super.createPage(page, source);
    } finally {
      await this.invalidateRouteCache();
    }

    logger.debug(
      { pageId: created._id, slug: created.slug },
      "Page route cache invalidated after create",
    );

    return created;
  }

  public async updatePage(
    id: string,
    update: PageUpdateModel,
    source: EventSource,
  ): Promise<void> {
    const logger = this.loggerFactory("updatePage");
    try {
      await super.updatePage(id, update, source);
    } finally {
      await this.invalidateRouteCache();
    }

    logger.debug(
      { pageId: id, slug: update.slug },
      "Page route cache invalidated after update",
    );
  }

  public async deletePage(
    id: string,
    source: EventSource,
  ): Promise<Page | null> {
    const logger = this.loggerFactory("deletePage");
    let deleted: Page | null;
    try {
      deleted = await super.deletePage(id, source);
    } finally {
      await this.invalidateRouteCache();
    }

    logger.debug(
      { pageId: id, slug: deleted?.slug },
      "Page route cache invalidated after delete",
    );

    return deleted;
  }

  public async deletePages(ids: string[], source: EventSource): Promise<void> {
    const logger = this.loggerFactory("deletePages");
    try {
      await super.deletePages(ids, source);
    } finally {
      await this.invalidateRouteCache();
    }

    logger.debug(
      { pageIds: ids },
      "Page route cache invalidated after bulk delete",
    );
  }
}
