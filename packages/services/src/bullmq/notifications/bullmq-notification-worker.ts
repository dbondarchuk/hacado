import { getLoggerFactory } from "@hacado/logger";
import {
  Email,
  PushNotificationRequest,
  TextMessage,
} from "@hacado/types/apps";
import type { CommunicationChannel } from "@hacado/types/communication";
import {
  EmailNotificationRequest,
  IServicesContainer,
  TextMessageNotificationRequest,
} from "@hacado/types/services";
import { Job } from "bullmq";
import { claimInsightEmailDispatch } from "../../avo-insights/email-dispatch";
import { createDefaultEmailService } from "../../email/factory";
import { emitCommunicationFailed } from "../../events/emit-communication-failed";
import {
  NotificationService,
  SystemNotificationService,
} from "../../notifications.service";
import { createDefaultTextMessageSender } from "../../text-message";
import { BaseBullMQClient } from "../base-bullmq-client";
import { NotificationJobData } from "./bullmq-notification-service";
import { BullMQNotificationConfig } from "./types";

type CommunicationFailedContext = {
  channel: CommunicationChannel;
  participant: string;
  memberId?: string;
  appointmentId?: string;
  customerId?: string;
};

export class BullMQNotificationWorker extends BaseBullMQClient {
  protected readonly config: BullMQNotificationConfig;

  constructor(
    config: BullMQNotificationConfig,
    protected readonly getServices: (
      organizationId: string,
    ) => IServicesContainer,
  ) {
    super(config, getLoggerFactory("BullMQNotificationWorker"));
    this.config = config;
    this.initializeWorkers();
  }

  private initializeWorkers(): void {
    const logger = this.loggerFactory("initializeWorkers");

    // Create email worker
    const emailWorker = this.createWorker(
      this.config.queues.email.name,
      this.processEmailJobs.bind(this),
      {
        concurrency: this.config.queues.email.concurrency,
      },
    );

    this.setupWorkerEventListeners(emailWorker, this.config.queues.email.name);

    // Create text message worker
    const textMessageWorker = this.createWorker(
      this.config.queues.textMessage.name,
      this.processTextMessageJobs.bind(this),
      {
        concurrency: this.config.queues.textMessage.concurrency,
      },
    );

    this.setupWorkerEventListeners(
      textMessageWorker,
      this.config.queues.textMessage.name,
    );

    const pushWorker = this.createWorker(
      this.config.queues.push.name,
      this.processPushJobs.bind(this),
      {
        concurrency: this.config.queues.push.concurrency,
      },
    );

    this.setupWorkerEventListeners(pushWorker, this.config.queues.push.name);

    logger.info("BullMQ notification workers initialized");
  }

  private async processEmailJobs(job: Job<NotificationJobData>): Promise<void> {
    const jobData = job.data;

    switch (jobData.type) {
      case "email":
        await this.processEmailJob(job);
        break;
      case "system-email":
        await this.processSystemEmailJob(job);
        break;
      default:
        throw new Error("Invalid job type for notification processor");
    }
  }

  private async processTextMessageJobs(
    job: Job<NotificationJobData>,
  ): Promise<void> {
    const jobData = job.data;

    switch (jobData.type) {
      case "text-message":
        await this.processTextMessageJob(job);
        break;
      case "system-text-message":
        await this.processSystemTextMessageJob(job);
        break;

      default:
        throw new Error("Invalid job type for text message processor");
    }
  }

  private async processPushJobs(job: Job<NotificationJobData>): Promise<void> {
    const jobData = job.data;

    if (jobData.type !== "push") {
      throw new Error("Invalid job type for push processor");
    }

    await this.processPushJob(job);
  }

  private async processPushJob(job: Job<NotificationJobData>): Promise<void> {
    const logger = this.loggerFactory("processPushJob");
    const jobData = job.data;

    if (jobData.type !== "push") {
      throw new Error("Invalid job type for push processor");
    }

    const pushData = jobData.data as PushNotificationRequest;
    const organizationId = jobData.organizationId;
    if (!organizationId) {
      throw new Error("organizationId is required in job data");
    }

    const services = this.getServices(organizationId);

    try {
      logger.info(
        {
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
          endpoint: pushData.endpoint,
          memberId: pushData.memberId,
          url: pushData.payload.url,
          tag: pushData.payload.tag,
          organizationId,
        },
        "Processing push notification job",
      );

      const result = await services.pushNotificationsService.sendToSubscription(
        {
          endpoint: pushData.endpoint,
          keys: pushData.keys,
          expirationTime: pushData.expirationTime,
          memberId: pushData.memberId,
        },
        pushData.payload,
      );

      if (result === "gone") {
        await services.pushNotificationsService.deleteSubscriptionByEndpoint(
          pushData.endpoint,
        );

        logger.info(
          { jobId: job.id, endpoint: pushData.endpoint },
          "Pruned gone push subscription after send",
        );
      }

      logger.info(
        { jobId: job.id, result },
        "Push notification job completed successfully",
      );
    } catch (error) {
      const err =
        error && typeof error === "object"
          ? {
              name: (error as { name?: string }).name,
              message:
                error instanceof Error
                  ? error.message
                  : (error as { message?: string }).message,
              statusCode: (error as { statusCode?: number }).statusCode,
              body: (error as { body?: string }).body,
              stack: error instanceof Error ? error.stack : undefined,
            }
          : { message: String(error) };

      logger.error(
        {
          err,
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
          endpoint: pushData.endpoint,
          memberId: pushData.memberId,
        },
        "Push notification job failed",
      );

      throw error;
    }
  }

  private async processEmailJob(job: Job<NotificationJobData>): Promise<void> {
    const logger = this.loggerFactory("processEmailJob");
    const jobData = job.data;

    if (jobData.type !== "email") {
      throw new Error("Invalid job type for email processor");
    }

    const emailData = jobData.data as EmailNotificationRequest;
    const organizationId = jobData.organizationId;
    if (!organizationId) {
      throw new Error("organizationId is required in job data");
    }

    const notificationService = this.getNotificationService(organizationId);

    try {
      if (
        emailData.idempotencyKey &&
        emailData.retryPolicy === "no-automatic-retry"
      ) {
        const decision = await claimInsightEmailDispatch(
          organizationId,
          this.getServices(organizationId),
          emailData,
        );

        if (!decision.shouldSend) {
          if (!decision.alreadyClaimed && emailData.communicationLogId) {
            await this.getServices(
              organizationId,
            ).communicationLogsService.update(emailData.communicationLogId, {
              status: "skipped",
              reason: decision.reason,
              retryable: false,
            });
          }

          return;
        }
      }

      await this.markSending(organizationId, emailData.communicationLogId, job);
      logger.info(
        {
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
          emailTo: Array.isArray(emailData.email.to)
            ? emailData.email.to.join(", ")
            : emailData.email.to,
          subject: emailData.email.subject,
          appointmentId: emailData.appointmentId,
          customerId: emailData.customerId,
          organizationId,
        },
        "Processing email notification job",
      );

      await notificationService.sendEmail({
        ...emailData,
        deliveryAttempt: {
          made: job.attemptsMade,
          max: job.opts.attempts ?? 1,
        },
      });

      logger.info(
        { jobId: job.id },
        "Email notification job completed successfully",
      );
    } catch (error) {
      logger.error(
        {
          error,
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
        },
        "Email notification job failed",
      );

      await this.markAttemptFailed(
        organizationId,
        emailData.communicationLogId,
        job,
        error,
        {
          channel: "email",
          participant: Array.isArray(emailData.email.to)
            ? emailData.email.to.join("; ")
            : emailData.email.to,
          memberId: emailData.memberId,
          appointmentId: emailData.appointmentId,
          customerId: emailData.customerId,
        },
      );

      throw error;
    }
  }

  private async processSystemEmailJob(
    job: Job<NotificationJobData>,
  ): Promise<void> {
    const logger = this.loggerFactory("processSystemEmailJob");
    const jobData = job.data;

    if (jobData.type !== "system-email") {
      throw new Error("Invalid job type for system email processor");
    }

    const email = jobData.data as Email;
    const notificationService = new SystemNotificationService(
      createDefaultEmailService(this.getServices("").assetsStorage),
      createDefaultTextMessageSender(),
    );

    try {
      logger.info(
        {
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
          emailTo: Array.isArray(email.to) ? email.to.join(", ") : email.to,
          subject: email.subject,
        },
        "Processing system email notification job",
      );

      await notificationService.sendSystemEmail(email);

      logger.info(
        { jobId: job.id },
        "System email notification job completed successfully",
      );
    } catch (error) {
      logger.error(
        {
          error,
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
        },
        "System email notification job failed",
      );

      throw error; // Re-throw to trigger retry mechanism
    }
  }

  private async processTextMessageJob(
    job: Job<NotificationJobData>,
  ): Promise<void> {
    const logger = this.loggerFactory("processTextMessageJob");
    const jobData = job.data;

    if (jobData.type !== "text-message") {
      throw new Error("Invalid job type for text message processor");
    }

    const textData = jobData.data as TextMessageNotificationRequest;
    const organizationId = jobData.organizationId;
    if (!organizationId) {
      throw new Error("organizationId is required in job data");
    }

    const notificationService = this.getNotificationService(organizationId);
    await this.markSending(organizationId, textData.communicationLogId, job);

    try {
      logger.info(
        {
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
          phone: textData.phone,
          sender: textData.sender,
          appointmentId: textData.appointmentId,
          customerId: textData.customerId,
          organizationId,
        },
        "Processing text message notification job",
      );

      await notificationService.sendTextMessage({
        ...textData,
        deliveryAttempt: {
          made: job.attemptsMade,
          max: job.opts.attempts ?? 1,
        },
      });

      logger.info(
        { jobId: job.id },
        "Text message notification job completed successfully",
      );
    } catch (error) {
      logger.error(
        {
          error,
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
        },
        "Text message notification job failed",
      );

      await this.markAttemptFailed(
        organizationId,
        textData.communicationLogId,
        job,
        error,
        {
          channel: "text-message",
          participant: textData.phone,
          memberId: textData.memberId,
          appointmentId: textData.appointmentId,
          customerId: textData.customerId,
        },
      );

      throw error;
    }
  }

  private async processSystemTextMessageJob(
    job: Job<NotificationJobData>,
  ): Promise<void> {
    const logger = this.loggerFactory("processSystemTextMessageJob");
    const jobData = job.data;

    if (jobData.type !== "system-text-message") {
      throw new Error("Invalid job type for system text message processor");
    }

    const textMessage = jobData.data as TextMessage;
    const notificationService = new SystemNotificationService(
      createDefaultEmailService(this.getServices("").assetsStorage),
      createDefaultTextMessageSender(),
    );

    try {
      logger.info(
        {
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
          phone: textMessage.phone,
          sender: textMessage.sender,
        },
        "Processing system text message notification job",
      );

      await notificationService.sendSystemTextMessage(textMessage);

      logger.info(
        { jobId: job.id },
        "System text message notification job completed successfully",
      );
    } catch (error) {
      logger.error(
        {
          error,
          jobId: job.id,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts,
        },
        "System text message notification job failed",
      );

      throw error; // Re-throw to trigger retry mechanism
    }
  }

  public async getWorkerStats(): Promise<{
    email: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
    };
    textMessage: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
    };
    push: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
    };
  }> {
    const [emailStats, textMessageStats, pushStats] = await Promise.all([
      this.getQueueStats(this.config.queues.email.name),
      this.getQueueStats(this.config.queues.textMessage.name),
      this.getQueueStats(this.config.queues.push.name),
    ]);

    return {
      email: emailStats,
      textMessage: textMessageStats,
      push: pushStats,
    };
  }

  public async start(): Promise<void> {
    const logger = this.loggerFactory("start");
    logger.info("Starting BullMQ notification worker");

    try {
      // Call parent start method to handle Redis connection
      await super.start();

      // Start all workers
      for (const [name, worker] of this.workers) {
        await worker.waitUntilReady();
        logger.info({ worker: name }, "Worker started");
      }

      logger.info("BullMQ notification worker started successfully");
    } catch (error) {
      logger.error({ error }, "Failed to start BullMQ notification worker");
      throw error;
    }
  }

  public async stop(): Promise<void> {
    const logger = this.loggerFactory("stop");
    logger.info("Stopping BullMQ notification worker");

    try {
      // Call parent stop method to handle cleanup
      await super.stop();
      logger.info("BullMQ notification worker stopped successfully");
    } catch (error) {
      logger.error({ error }, "Error stopping BullMQ notification worker");
    }
  }
  /**
   * Start the worker and keep it running until it crashes or is stopped
   * This method will block until the worker encounters a fatal error
   */
  public async run(): Promise<void> {
    const logger = this.loggerFactory("runUntilCrash");

    try {
      await this.start();
      logger.info("BullMQ notification worker started successfully");

      // Set up graceful shutdown handlers
      const gracefulShutdown = async (signal: string) => {
        logger.info(
          { signal },
          "Received shutdown signal, stopping worker gracefully",
        );

        await this.stop();
        process.exit(0);
      };

      process.on("SIGINT", () => gracefulShutdown("SIGINT"));
      process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

      // Keep the process alive and wait for worker errors
      await new Promise<void>((resolve, reject) => {
        // Listen for worker errors
        for (const [workerName, worker] of this.workers) {
          worker.on("error", (error: Error) => {
            logger.error(
              { error, worker: workerName },
              "Worker encountered fatal error",
            );

            reject(error);
          });
        }

        // Listen for Redis connection errors
        this.redis.on("error", (error: Error) => {
          logger.error({ error }, "Redis connection error");
          reject(error);
        });

        // Listen for Redis connection close
        this.redis.on("close", () => {
          logger.warn("Redis connection closed");
          reject(new Error("Redis connection closed"));
        });

        // Keep the process alive
        const keepAlive = () => {
          setTimeout(keepAlive, 1000);
        };

        keepAlive();
      });
    } catch (error) {
      logger.error({ error }, "Worker crashed with error");
      await this.stop();
      throw error;
    }
  }

  /**
   * Start the worker and run it indefinitely with automatic restart on crashes
   * This method will restart the worker if it crashes, with exponential backoff
   */
  public async runWithRestart(
    maxRestarts: number = 10,
    restartDelay: number = 5000,
  ): Promise<void> {
    const logger = this.loggerFactory("runWithRestart");
    let restartCount = 0;

    while (restartCount < maxRestarts) {
      try {
        logger.info({ restartCount, maxRestarts }, "Starting worker");
        await this.run();
      } catch (error) {
        restartCount++;
        logger.error(
          { error, restartCount, maxRestarts },
          "Worker crashed, attempting restart",
        );

        if (restartCount >= maxRestarts) {
          logger.error({ maxRestarts }, "Max restarts reached, giving up");
          throw new Error(`Worker crashed ${maxRestarts} times, giving up`);
        }

        // Exponential backoff delay
        const delay = restartDelay * Math.pow(2, restartCount - 1);
        logger.info({ delay }, "Waiting before restart");
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  private attemptCounts(job: Job, failed: boolean, retryableError: boolean) {
    const max = job.opts.attempts ?? 1;
    const retriesDone = failed ? job.attemptsMade + 1 : job.attemptsMade;
    const retriesLeft = Math.max(
      0,
      max - (failed ? retriesDone : job.attemptsMade + 1),
    );

    return {
      retriesDone,
      retriesLeft,
      retryable: failed && retryableError && retriesLeft > 0,
    };
  }

  private async markSending(
    organizationId: string,
    logId: string | undefined,
    job: Job,
  ) {
    if (!logId) {
      return;
    }

    const counts = this.attemptCounts(job, false, false);
    await this.getServices(organizationId).communicationLogsService.update(
      logId,
      {
        status: "sending",
        reason: null,
        retryable: false,
        retriesDone: counts.retriesDone,
        retriesLeft: counts.retriesLeft,
      },
    );
  }

  private async markAttemptFailed(
    organizationId: string,
    logId: string | undefined,
    job: Job,
    error: unknown,
    context: CommunicationFailedContext,
    retryableError = true,
  ) {
    if (!logId) {
      return;
    }

    const services = this.getServices(organizationId);
    const counts = this.attemptCounts(job, true, retryableError);
    const reason = error instanceof Error ? error.message : "Send failed";
    await services.communicationLogsService.update(logId, {
      status: "failed",
      reason,
      retryable: counts.retryable,
      retriesDone: counts.retriesDone,
      retriesLeft: counts.retriesLeft,
    });

    if (counts.retryable) {
      return;
    }

    await emitCommunicationFailed(services.eventService, {
      logId,
      channel: context.channel,
      participant: context.participant,
      memberId: context.memberId,
      appointmentId: context.appointmentId,
      customerId: context.customerId,
      reason,
      cause: "send",
    });
  }

  private getNotificationService(organizationId: string): NotificationService {
    const services = this.getServices(organizationId);
    const defaultEmailService = createDefaultEmailService(
      services.assetsStorage,
    );

    return new NotificationService(
      organizationId,
      services.configurationService,
      services.connectedAppsService,
      services.communicationLogsService,
      defaultEmailService,
      services.billingService,
      services.eventService,
      services.organizationService,
      services.shortLinksService,
      services.redisClient,
      services.textMessageConfigurationService,
    );
  }
}
