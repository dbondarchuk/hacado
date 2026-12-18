import type { Db } from "mongodb";
import { randomUUID } from "node:crypto";
import {
  prospectServiceInputSchema,
  prospectServiceRecordSchema,
  prospectServiceSchema,
  type Prospect,
  type ProspectDemo,
  type ProspectService,
} from "../types";
import { prospectsDatabase } from "./database";

type Catalog = { _id: string; revision: number; services: ProspectService[] };

/** Prospect services are stored separately and updated atomically as a catalog. */
export class ProspectServicesService {
  constructor(private readonly db: Db) {}
  private get catalogs() {
    return this.db.collection<Catalog>("prospect_services");
  }
  private get prospects() {
    return this.db.collection<Prospect>("prospects");
  }
  private get demos() {
    return this.db.collection<ProspectDemo>("prospect_demos");
  }
  async list(prospectId: string) {
    return (await this.catalogs.findOne({ _id: prospectId }))?.services ?? [];
  }
  private async change(
    prospectId: string,
    apply: (current: ProspectService[]) => ProspectService[],
  ) {
    for (let attempt = 0; attempt < 8; attempt++) {
      if (
        !(await this.prospects.findOne({
          _id: prospectId,
          deleting: { $ne: true },
        }))
      ) {
        return false;
      }

      let catalog = await this.catalogs.findOne({ _id: prospectId });
      if (!catalog) {
        try {
          await this.catalogs.insertOne({
            _id: prospectId,
            revision: 0,
            services: [],
          });
        } catch (error) {
          if (
            !(
              typeof error === "object" &&
              error !== null &&
              "code" in error &&
              error.code === 11000
            )
          ) {
            throw error;
          }
        }

        catalog = await this.catalogs.findOne({ _id: prospectId });
        if (!catalog) continue;
      }

      const next = apply(catalog.services);
      if (next.length > 50) {
        throw new Error("A prospect can have at most 50 services");
      }

      if (
        catalog.services.length &&
        !next.length &&
        (await this.demos.findOne({ prospectId, deleting: { $ne: true } }))
      ) {
        throw new Error(
          "Keep at least one service while this prospect has demos",
        );
      }

      if (JSON.stringify(next) === JSON.stringify(catalog.services)) {
        return true;
      }

      const updated = await this.catalogs.updateOne(
        { _id: prospectId, revision: catalog.revision },
        { $set: { services: next }, $inc: { revision: 1 } },
      );

      if (!updated.matchedCount) continue;

      // A demo may have been created between the initial check and this write.
      if (
        catalog.services.length &&
        !next.length &&
        (await this.demos.findOne({ prospectId, deleting: { $ne: true } }))
      ) {
        const restored = await this.catalogs.updateOne(
          { _id: prospectId, revision: catalog.revision + 1 },
          { $set: { services: catalog.services }, $inc: { revision: 1 } },
        );

        if (!restored.matchedCount) {
          throw new Error("Services changed concurrently; retry the request");
        }

        throw new Error(
          "Keep at least one service while this prospect has demos",
        );
      }

      if (
        !(await this.prospects.findOne({
          _id: prospectId,
          deleting: { $ne: true },
        }))
      ) {
        await this.catalogs.deleteOne({ _id: prospectId });
        return false;
      }

      await this.demos.updateMany(
        { prospectId, deleting: { $ne: true } },
        { $set: { updatedAt: new Date() }, $inc: { revision: 1 } },
      );

      return true;
    }

    throw new Error("Services changed concurrently; retry the request");
  }
  async replace(prospectId: string, inputs: unknown[]) {
    const parsed = inputs.map((input) =>
      prospectServiceInputSchema.parse(input),
    );

    return this.change(prospectId, (current) => {
      const existing = new Set(current.map((item) => item._id));
      const seen = new Set<string>();
      return parsed.map((item) => {
        const id = item._id ?? randomUUID();
        if (seen.has(id) || (item._id && !existing.has(id))) {
          throw new Error("Invalid or duplicate service ID");
        }

        seen.add(id);
        return prospectServiceRecordSchema.parse({ ...item, _id: id });
      });
    });
  }
  async create(prospectId: string, input: unknown) {
    const service = prospectServiceRecordSchema.parse({
      ...prospectServiceSchema.strict().parse(input),
      _id: randomUUID(),
    });

    return (await this.change(prospectId, (current) => [...current, service]))
      ? service
      : null;
  }
  async update(
    prospectId: string,
    id: string,
    input: unknown,
    partial: boolean,
  ) {
    const patch = (
      partial
        ? prospectServiceSchema.partial().strict()
        : prospectServiceSchema.strict()
    ).parse(input);

    let found = false;
    const updated = await this.change(prospectId, (current) => {
      found = false;
      return current.map((item) => {
        if (item._id !== id) return item;

        found = true;
        return prospectServiceRecordSchema.parse({
          ...(partial ? item : {}),
          ...patch,
          _id: id,
        });
      });
    });

    return updated && found;
  }
  async delete(prospectId: string, id: string) {
    let found = false;
    const updated = await this.change(prospectId, (current) => {
      found = current.some((item) => item._id === id);
      return current.filter((item) => item._id !== id);
    });

    return updated && found;
  }
  async deleteAll(prospectId: string) {
    await this.catalogs.deleteOne({ _id: prospectId });
  }
}

export async function getProspectServicesService() {
  return new ProspectServicesService(await prospectsDatabase());
}
