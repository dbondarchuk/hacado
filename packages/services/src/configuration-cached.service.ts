import {
  Configuration,
  ConfigurationKey,
  ConfigurationOption,
} from "@hacado/types/configuration";
import type { EventSource } from "@hacado/types/events";
import { IEventService } from "@hacado/types/services";
import type { Redis } from "ioredis";
import { cache } from "react";
import { ConfigurationService } from "./configuration.service";

/** Core configuration may be created during setup after an earlier cache miss. */
function isEmptyCoreConfiguration(
  key: ConfigurationKey,
  value: unknown,
): boolean {
  return (
    (key === "general" || key === "brand" || key === "booking") &&
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === 0
  );
}

export class CachedConfigurationService extends ConfigurationService {
  private static readonly REDIS_KEY_PREFIX = "org:config:";
  private static readonly REDIS_TTL_SECONDS = 60 * 60 * 24; // 24 hours

  public constructor(
    organizationId: string,
    eventService: IEventService,
    protected readonly redisClient: Redis,
    private readonly bypassReadCache = false,
  ) {
    super(organizationId, eventService);
  }

  private getRedisKey(key: ConfigurationKey): string {
    return `${CachedConfigurationService.REDIS_KEY_PREFIX}${this.organizationId}:${key}`;
  }

  private async getFromRedisCache(
    key: ConfigurationKey,
  ): Promise<string | null> {
    const logger = this.loggerFactory("getFromRedisCache");
    logger.debug({ key }, "Getting configuration cache from Redis");
    try {
      const value = await this.redisClient.get(this.getRedisKey(key));
      logger.debug({ key }, "Configuration cache retrieved from Redis");
      return value;
    } catch (error) {
      logger.warn({ error, key }, "Redis lookup failed");
      return null;
    }
  }

  private async writeRedisCache(
    key: ConfigurationKey,
    value: unknown,
  ): Promise<void> {
    const logger = this.loggerFactory("writeRedisCache");
    logger.debug({ key }, "Writing configuration cache");
    try {
      await this.redisClient.setex(
        this.getRedisKey(key),
        CachedConfigurationService.REDIS_TTL_SECONDS,
        JSON.stringify(value),
      );

      logger.debug({ key }, "Configuration cache written");
    } catch (error) {
      logger.warn({ error, key }, "Failed to write configuration cache");
    }
  }

  public async invalidateRedisCache(
    ...keys: ConfigurationKey[]
  ): Promise<void> {
    const logger = this.loggerFactory("invalidateRedisCache");
    logger.debug({ keys }, "Invalidating configuration cache");

    if (keys.length === 0) {
      logger.debug({ keys }, "No keys to invalidate");
      return;
    }

    const redisKeys = keys.map((key) => this.getRedisKey(key));

    try {
      logger.debug({ keys }, "Deleting keys from Redis");
      await this.redisClient.del(...redisKeys);
      logger.debug({ keys }, "Keys deleted from Redis");
    } catch (error) {
      logger.warn({ error, keys }, "Failed to invalidate configuration cache");
    }
  }

  private async fetchConfiguration<T extends ConfigurationKey>(
    key: T,
  ): Promise<ConfigurationOption<T>["value"]> {
    const logger = this.loggerFactory("fetchConfiguration");
    const cached = await this.getFromRedisCache(key);

    if (cached !== null) {
      const cachedValue = JSON.parse(cached) as ConfigurationOption<T>["value"];
      if (!isEmptyCoreConfiguration(key, cachedValue)) {
        logger.debug({ key }, "Configuration cache hit");
        return cachedValue;
      }

      // Older setup flows could cache a miss before saving directly to MongoDB.
      await this.invalidateRedisCache(key);
    }

    logger.debug({ key }, "Configuration cache miss");

    const value = await super.getConfiguration(key);
    logger.debug({ key }, "Configuration fetched from database");
    if (!isEmptyCoreConfiguration(key, value)) {
      await this.writeRedisCache(key, value);
      logger.debug({ key }, "Configuration cache written");
    }

    return value;
  }

  private cachedGetConfiguration = cache(
    async <T extends ConfigurationKey>(
      key: T,
    ): Promise<ConfigurationOption<T>["value"]> => this.fetchConfiguration(key),
  );

  private cachedGetConfigurations = cache(
    async <K extends ConfigurationKey>(
      ...keys: K[]
    ): Promise<Pick<Configuration, K>> => {
      const entries = await Promise.all(
        keys.map(
          async (key) => [key, await this.cachedGetConfiguration(key)] as const,
        ),
      );

      return Object.fromEntries(entries) as Pick<Configuration, K>;
    },
  );

  public async getConfiguration<T extends ConfigurationKey>(
    key: T,
  ): Promise<ConfigurationOption<T>["value"]> {
    if (this.bypassReadCache) return super.getConfiguration(key);

    return this.cachedGetConfiguration(key);
  }

  public async getConfigurations<K extends ConfigurationKey>(
    ...keys: K[]
  ): Promise<Pick<Configuration, K>> {
    if (this.bypassReadCache) return super.getConfigurations(...keys);

    return this.cachedGetConfigurations(...keys);
  }

  public async setConfiguration<T extends ConfigurationKey>(
    key: T,
    configuration: ConfigurationOption<T>["value"],
    source: EventSource,
  ): Promise<void> {
    const logger = this.loggerFactory("setConfiguration");
    logger.debug({ key }, "Setting configuration");
    try {
      await super.setConfiguration(key, configuration, source);
    } finally {
      // A notification failure can occur after MongoDB has already committed.
      await this.invalidateRedisCache(key);
    }

    logger.debug({ key }, "Configuration set and invalidated");
    await this.writeRedisCache(key, configuration);
    logger.debug({ key }, "Configuration written");
  }
}
