import type { Redis } from "ioredis";

export type JobEnvelope = {
  type: string;
  organizationId: string;
  requestId?: string;
  payload: unknown;
};

export interface AvoWorkerJob<TPayload, TResult> {
  validate(payload: unknown): TPayload;
  execute(
    context: {
      signal: AbortSignal;
      finalAttempt?: boolean;
      organizationId: string;
      requestId?: string;
      redis: Redis;
      cancelled: () => Promise<boolean>;
      progress: (stage: string, label: string) => Promise<void>;
      screenshotProgress: (screenshot: {
        storageKey: string;
        viewport: "desktop" | "mobile";
        width: number;
        height: number;
      }) => Promise<void>;
    },
    payload: TPayload,
  ): Promise<TResult>;
}

export class JobRegistry {
  private readonly jobs = new Map<string, AvoWorkerJob<any, unknown>>();

  register<TPayload, TResult>(
    name: string,
    job: AvoWorkerJob<TPayload, TResult>,
  ): void {
    if (!name || this.jobs.has(name)) {
      throw new Error(`Duplicate or empty Avo job type: ${name}`);
    }

    this.jobs.set(name, job);
  }

  get(envelope: unknown): {
    job: AvoWorkerJob<any, unknown>;
    payload: unknown;
    organizationId: string;
    requestId?: string;
  } {
    if (!envelope || typeof envelope !== "object") {
      throw new Error("Invalid Avo job envelope");
    }

    const value = envelope as Partial<JobEnvelope>;
    if (
      typeof value.type !== "string" ||
      typeof value.organizationId !== "string" ||
      !/^[a-f\d]{24}$/i.test(value.organizationId)
    ) {
      throw new Error("Invalid Avo job envelope");
    }

    const job = this.jobs.get(value.type);
    if (!job) throw new Error(`Unknown Avo job type: ${value.type}`);

    return {
      job,
      payload: job.validate(value.payload),
      organizationId: value.organizationId,
      requestId:
        typeof value.requestId === "string" &&
        /^[a-zA-Z0-9-]{1,100}$/.test(value.requestId)
          ? value.requestId
          : undefined,
    };
  }
}
