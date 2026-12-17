import type { Db } from "mongodb";
import { randomUUID } from "node:crypto";
import {
  prospectDemoBriefSchema,
  prospectDemoSlugSchema,
  prospectInternalLinksSchema,
  type ProspectDemo,
  type ProspectDemoBrief,
  type ProspectDemoJob,
  type ProspectDemoSite,
  type ProspectInternalLinks,
} from "../types";
import { ProspectAssetsService } from "./assets";
import { prospectsDatabase } from "./database";
import { prospectsGenerationQueue } from "./queue";

/** Payment settings configure the simulation independently of AI page generation. */
function withCurrentDraftPayment(demo: ProspectDemo): ProspectDemo {
  if (!demo.draft?.brief) return demo;

  const { demoPayment: _previousPayment, ...brief } = demo.draft.brief;
  return {
    ...demo,
    draft: {
      ...demo.draft,
      brief: {
        ...brief,
        ...(demo.brief.demoPayment
          ? { demoPayment: demo.brief.demoPayment }
          : {}),
      },
    },
  };
}

/** This store never touches organization, customer, booking, or payment collections. */
export class ProspectsService {
  constructor(private readonly db: Db) {}

  private get demos() {
    return this.db.collection<ProspectDemo>("prospect_demos");
  }
  private get jobs() {
    return this.db.collection<ProspectDemoJob>("prospect_demo_jobs");
  }

  async ensureIndexes() {
    await Promise.all([
      this.demos.createIndex({ slug: 1 }, { unique: true }),
      this.jobs.createIndex({ demoId: 1, createdAt: -1 }),
    ]);
  }

  async create(
    slug: string,
    brief: ProspectDemoBrief,
    internalLinks?: ProspectInternalLinks,
  ): Promise<ProspectDemo> {
    const now = new Date();
    const demo: ProspectDemo = {
      _id: randomUUID(),
      slug: prospectDemoSlugSchema.parse(slug),
      brief: prospectDemoBriefSchema.parse(brief),
      ...(internalLinks !== undefined
        ? { internalLinks: prospectInternalLinksSchema.parse(internalLinks) }
        : {}),
      active: false,
      revision: 0,
      createdAt: now,
      updatedAt: now,
    };

    await this.ensureIndexes();
    await this.demos.insertOne(demo);
    return demo;
  }

  async list() {
    const demos = await this.demos.find().sort({ updatedAt: -1 }).toArray();
    return Promise.all(
      demos.map(async (demo) => ({
        ...withCurrentDraftPayment(demo),
        latestJob: await this.jobs.findOne(
          { demoId: demo._id },
          { sort: { createdAt: -1 } },
        ),
      })),
    );
  }
  async get(id: string) {
    const demo = await this.demos.findOne({ _id: id });
    return demo ? withCurrentDraftPayment(demo) : null;
  }
  async getWithLatestJob(id: string) {
    const demo = await this.get(id);
    if (!demo) return null;

    const latestJob = await this.jobs.findOne(
      { demoId: id },
      { sort: { createdAt: -1 } },
    );

    return { ...demo, latestJob };
  }
  async getPublic(
    slug: string,
  ): Promise<{ slug: string; published: ProspectDemoSite } | null> {
    const demo = await this.demos.findOne(
      {
        slug,
        active: true,
        deleting: { $ne: true },
        published: { $exists: true },
      },
      { projection: { _id: 0, slug: 1, published: 1 } },
    );

    if (!demo?.published) return null;

    const { instructions: _instructions, ...publicBrief } =
      demo.published.brief;

    return {
      slug: demo.slug,
      published: { ...demo.published, brief: publicBrief },
    };
  }
  async updateBrief(
    id: string,
    brief: ProspectDemoBrief,
    internalLinks?: ProspectInternalLinks,
  ) {
    return this.demos.updateOne(
      { _id: id, deleting: { $ne: true } },
      {
        $set: {
          brief: prospectDemoBriefSchema.parse(brief),
          ...(internalLinks !== undefined
            ? {
                internalLinks: prospectInternalLinksSchema.parse(internalLinks),
              }
            : {}),
          updatedAt: new Date(),
        },
        $inc: { revision: 1 },
      },
    );
  }
  async saveDraft(id: string, draft: ProspectDemoSite) {
    return this.demos.updateOne(
      { _id: id, deleting: { $ne: true } },
      {
        $set: {
          draft: {
            ...draft,
            brief: prospectDemoBriefSchema.parse(draft.brief),
          },
          updatedAt: new Date(),
        },
        $inc: { revision: 1 },
      },
    );
  }
  async saveDraftIfUnchanged(
    id: string,
    revision: number,
    draft: ProspectDemoSite,
  ) {
    return this.demos.updateOne(
      { _id: id, revision, deleting: { $ne: true } },
      {
        $set: {
          draft: {
            ...draft,
            brief: prospectDemoBriefSchema.parse(draft.brief),
          },
          updatedAt: new Date(),
        },
        $inc: { revision: 1 },
      },
    );
  }
  async saveGeneratedDraft(
    id: string,
    revision: number,
    jobId: string,
    draft: ProspectDemoSite,
  ) {
    return this.demos.updateOne(
      { _id: id, revision, generationJobId: jobId, deleting: { $ne: true } },
      {
        $set: {
          draft: {
            ...draft,
            brief: prospectDemoBriefSchema.parse(draft.brief),
          },
          updatedAt: new Date(),
        },
        $inc: { revision: 1 },
        $unset: { generationJobId: "", pendingImageChanges: "" },
      },
    );
  }
  async publish(id: string) {
    // Copy the current draft atomically, including the current payment settings.
    return this.demos.updateOne(
      { _id: id, deleting: { $ne: true }, draft: { $exists: true } },
      [
        {
          $set: {
            published: {
              $mergeObjects: [
                "$draft",
                {
                  brief: {
                    $setField: {
                      field: "demoPayment",
                      input: "$draft.brief",
                      value: { $ifNull: ["$brief.demoPayment", "$$REMOVE"] },
                    },
                  },
                },
              ],
            },
            active: true,
            updatedAt: "$$NOW",
            revision: { $add: ["$revision", 1] },
          },
        },
      ],
    );
  }
  async deactivate(id: string) {
    return this.demos.updateOne(
      { _id: id },
      { $set: { active: false, updatedAt: new Date() }, $inc: { revision: 1 } },
    );
  }
  async createJob(
    demoId: string,
    instruction?: string,
  ): Promise<ProspectDemoJob> {
    if (!(await this.demos.findOne({ _id: demoId, deleting: { $ne: true } }))) {
      throw new Error("Demo not found");
    }

    const now = new Date();
    const job: ProspectDemoJob = {
      _id: randomUUID(),
      demoId,
      instruction,
      status: "queued",
      createdAt: now,
      updatedAt: now,
    };

    await this.jobs.insertOne(job);
    if (!(await this.demos.findOne({ _id: demoId, deleting: { $ne: true } }))) {
      await this.jobs.deleteOne({ _id: job._id });
      throw new Error("Demo not found");
    }

    return job;
  }

  async delete(id: string) {
    const demo = await this.demos.findOne({ _id: id });
    if (!demo) return "not-found" as const;
    if (
      await this.jobs.findOne({
        demoId: id,
        status: { $in: ["queued", "running"] },
      })
    ) {
      return "generation-active" as const;
    }

    const marked = await this.demos.updateOne(
      { _id: id },
      { $set: { deleting: true }, $inc: { revision: 1 } },
    );

    if (!marked.matchedCount) return "not-found" as const;

    if (
      await this.jobs.findOne({
        demoId: id,
        status: { $in: ["queued", "running"] },
      })
    ) {
      await this.demos.updateOne({ _id: id }, { $unset: { deleting: "" } });
      return "generation-active" as const;
    }

    const jobs = await this.jobs.find({ demoId: id }).toArray();
    if (jobs.length) {
      const queue = prospectsGenerationQueue();
      for (const job of jobs) {
        const queued = await queue.getJob(job._id);
        if (queued) {
          // A cancelled active worker releases its BullMQ lock asynchronously.
          if (
            job.status === "cancelled" &&
            (await queued.getState()) === "active"
          ) {
            continue;
          }

          await queued.remove();
        }
      }
    }

    await new ProspectAssetsService(this.db).deleteAll(id);
    await this.jobs.deleteMany({ demoId: id });
    await this.demos.deleteOne({ _id: id, deleting: true });
    return "deleted" as const;
  }

  async enqueueGeneration(demoId: string, instruction?: string) {
    const job = await this.createJob(demoId, instruction);
    try {
      await prospectsGenerationQueue().add(
        "generate",
        { jobId: job._id },
        {
          jobId: job._id,
          removeOnComplete: 100,
          removeOnFail: 100,
        },
      );
    } catch (error) {
      await this.updateJob(job._id, "failed", "Could not enqueue generation");
      throw error;
    }

    return job;
  }
  async getJob(id: string) {
    return this.jobs.findOne({ _id: id });
  }
  async cancelJob(id: string) {
    let job = await this.jobs.findOneAndUpdate(
      { _id: id, status: { $in: ["queued", "running"] } },
      { $set: { status: "cancelled", updatedAt: new Date() } },
      { returnDocument: "after" },
    );

    if (!job) {
      const existing = await this.getJob(id);
      if (!existing) return "not-found" as const;
      if (existing.status !== "cancelled") return "finished" as const;

      job = existing;
    }

    // Removing this job's token prevents it from saving even if its request finishes later.
    await this.demos.updateOne(
      { _id: job.demoId, generationJobId: id },
      { $unset: { generationJobId: "" }, $set: { updatedAt: new Date() } },
    );

    return "cancelled" as const;
  }
  async claimJob(id: string) {
    return this.jobs.findOneAndUpdate(
      { _id: id, status: "queued" },
      { $set: { status: "running", updatedAt: new Date() } },
      { returnDocument: "after" },
    );
  }
  async beginGeneration(demoId: string, jobId: string) {
    const result = await this.demos.updateOne(
      { _id: demoId, deleting: { $ne: true } },
      { $set: { generationJobId: jobId } },
    );

    if (!result.matchedCount) return false;
    if ((await this.getJob(jobId))?.status === "running") return true;

    await this.demos.updateOne(
      { _id: demoId, generationJobId: jobId },
      { $unset: { generationJobId: "" } },
    );

    return false;
  }
  async updateJob(
    id: string,
    status: ProspectDemoJob["status"],
    error?: string,
    qualityNotes?: string[],
  ) {
    return this.jobs.updateOne(
      { _id: id, status: { $in: ["queued", "running"] } },
      {
        $set: {
          status,
          updatedAt: new Date(),
          ...(error ? { error } : {}),
          ...(qualityNotes?.length ? { qualityNotes } : {}),
        },
        ...(!error ? { $unset: { error: "" } } : {}),
      },
    );
  }
}

/** Creates the service using the prospect-specific MongoDB connection. */
export async function getProspectsService() {
  return new ProspectsService(await prospectsDatabase());
}
