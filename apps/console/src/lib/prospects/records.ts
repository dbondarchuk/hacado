import type { Db } from "mongodb";
import { randomUUID } from "node:crypto";
import {
  prospectInputSchema,
  prospectPatchSchema,
  prospectRecordSchema,
  prospectSite,
  prospectSiteSchema,
  type Prospect,
  type ProspectDemo,
  type ProspectDemoSettings,
  type ProspectInput,
  type ProspectPatch,
} from "../types";
import { ProspectAssetsService } from "./assets";
import { prospectsDatabase } from "./database";
import { ProspectsService } from "./service";
import { ProspectServicesService } from "./services";

function prospectSiteFields(value: ProspectInput) {
  const keys = Object.keys(prospectSiteSchema.shape).filter(
    (key) => key !== "services",
  );

  return Object.fromEntries(
    keys.map((key) => [key, value[key as keyof ProspectInput]]),
  );
}

/** Prospect records are independent of the generated demo documents. */
export class ProspectRecordsService {
  constructor(private readonly db: Db) {}

  private get prospects() {
    return this.db.collection<Prospect>("prospects");
  }
  private get demos() {
    return this.db.collection<ProspectDemo>("prospect_demos");
  }

  async list() {
    const prospects = await this.prospects
      .find()
      .sort({ updatedAt: -1 })
      .toArray();

    const demos = await this.demos
      .find({}, { projection: { _id: 1, prospectId: 1 } })
      .toArray();

    const counts = new Map<string, number>();
    for (const demo of demos) {
      const id = demo.prospectId;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }

    return prospects.map((prospect) => ({
      ...prospect,
      status: prospect.status ?? "discovered",
      demoCount: counts.get(prospect._id) ?? 0,
    }));
  }

  async get(id: string) {
    const prospect = await this.prospects.findOne({ _id: id });
    return prospect
      ? { ...prospect, status: prospect.status ?? "discovered" }
      : null;
  }

  async create(input: ProspectInput) {
    const now = new Date();
    const prospect: Prospect = prospectRecordSchema.parse({
      ...prospectInputSchema.parse(input),
      status: input.status ?? "discovered",
      _id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    });

    await this.prospects.insertOne(prospect);
    return prospect;
  }

  async update(id: string, input: ProspectInput) {
    const previous = await this.get(id);
    if (!previous) return false;

    const parsed = {
      ...prospectInputSchema.parse(input),
      status: input.status ?? "discovered",
    };

    if (await this.demos.findOne({ prospectId: id })) {
      prospectSite(parsed, await new ProspectServicesService(this.db).list(id));
    }

    const result = await this.prospects.updateOne(
      { _id: id, deleting: { $ne: true } },
      {
        $set: { ...parsed, updatedAt: new Date() },
        $unset: Object.fromEntries(
          Object.keys(prospectInputSchema.shape)
            .filter((key) => !(key in parsed))
            .map((key) => [key, ""]),
        ),
      },
    );

    if (
      result.matchedCount &&
      JSON.stringify(prospectSiteFields(previous)) !==
        JSON.stringify(prospectSiteFields(parsed))
    ) {
      await this.syncDemos(id);
    }

    return result.matchedCount === 1;
  }

  async patch(id: string, input: ProspectPatch) {
    const patch = prospectPatchSchema.parse(input);
    const previous = await this.get(id);
    if (!previous) return false;

    const next = {
      ...previous,
      ...patch,
      ...(patch.address
        ? { address: { ...previous.address, ...patch.address } }
        : {}),
    };

    const changed =
      JSON.stringify(prospectSiteFields(previous)) !==
      JSON.stringify(prospectSiteFields(next));

    if (changed && (await this.demos.findOne({ prospectId: id }))) {
      prospectSite(next, await new ProspectServicesService(this.db).list(id));
    }

    const fields: Record<string, unknown> = {};
    const unset: Record<string, ""> = {};
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) continue;

      if (key === "address") {
        for (const [field, nested] of Object.entries(value)) {
          if (nested !== undefined) fields[`address.${field}`] = nested;
          else unset[`address.${field}`] = "";
        }
      } else fields[key] = value;
    }

    const result = await this.prospects.updateOne(
      { _id: id, deleting: { $ne: true } },
      { $set: { ...fields, updatedAt: new Date() }, $unset: unset },
    );

    if (result.matchedCount && changed) await this.syncDemos(id);
    return !!result.matchedCount;
  }

  async syncDemos(id: string) {
    await this.demos.updateMany(
      { prospectId: id, deleting: { $ne: true } },
      { $set: { updatedAt: new Date() }, $inc: { revision: 1 } },
    );
  }

  async createDemo(id: string, slug: string, brief: ProspectDemoSettings) {
    const prospect = await this.get(id);
    if (!prospect || prospect.deleting) return null;

    const service = new ProspectsService(this.db);
    prospectSite(prospect, await new ProspectServicesService(this.db).list(id));
    const demo = await service.create(slug, brief, id);
    if (!(await this.prospects.findOne({ _id: id, deleting: { $ne: true } }))) {
      await service.delete(demo._id);
      return null;
    }

    try {
      const current = await this.prospects.findOne({
        _id: id,
        deleting: { $ne: true },
      });

      if (!current) {
        await service.delete(demo._id);
        return null;
      }

      prospectSite(
        current,
        await new ProspectServicesService(this.db).list(id),
      );
    } catch (error) {
      await service.delete(demo._id);
      throw error;
    }

    return await service.get(demo._id);
  }

  async delete(id: string) {
    if (!(await this.get(id))) return "not-found" as const;

    const demos = new ProspectsService(this.db);
    const linked = await demos.listForProspect(id);
    if (
      linked.some(
        (demo) =>
          demo.latestJob?.status === "queued" ||
          demo.latestJob?.status === "running",
      )
    ) {
      return "generation-active" as const;
    }

    const marked = await this.prospects.updateOne(
      { _id: id },
      { $set: { deleting: true } },
    );

    if (!marked.matchedCount) return "not-found" as const;

    for (const demo of await demos.listForProspect(id)) {
      const result = await demos.delete(demo._id);
      if (result === "generation-active") {
        await this.prospects.updateOne(
          { _id: id },
          { $unset: { deleting: "" } },
        );

        return result;
      }
    }

    await new ProspectAssetsService(this.db).deleteAll(id);
    await new ProspectServicesService(this.db).deleteAll(id);
    await this.prospects.deleteOne({ _id: id, deleting: true });
    return "deleted" as const;
  }
}

export async function getProspectRecordsService() {
  return new ProspectRecordsService(await prospectsDatabase());
}
