import { isAuthorized } from "@/lib/access";
import { resolveConsoleOrigin } from "@/lib/auth";
import { consoleBasePath } from "@/lib/paths";
import {
  getProspectAssetsService,
  MAX_ASSET_SIZE,
} from "@/lib/prospects/assets";
import { importPublicFile } from "@/lib/prospects/import-file";
import { getProspectsService } from "@/lib/prospects/service";
import {
  prospectDemoBriefSchema,
  prospectDemoSlugSchema,
  prospectInternalLinksSchema,
} from "@/lib/types";
import { z } from "zod";

type Context = { params: Promise<{ path?: string[] }> };

async function boundedBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) {
    throw new Error("File exceeds 10 MB");
  }

  if (!request.body) throw new Error("Request body is required");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw new Error("File exceeds 10 MB");
    }

    chunks.push(value);
  }

  return Buffer.concat(chunks);
}

const createSchema = z.object({
  slug: prospectDemoSlugSchema,
  brief: prospectDemoBriefSchema,
  internalLinks: prospectInternalLinksSchema.optional(),
});

async function handle(request: Request, context: Context) {
  if (!(await isAuthorized(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const path = (await context.params).path ?? [];
  const service = await getProspectsService();
  try {
    if (
      path[0] &&
      path[1] === "assets" &&
      (path.length === 2 || path.length === 3)
    ) {
      const assets = await getProspectAssetsService();
      if (!(await service.get(path[0]))) {
        return Response.json({ error: "Not found" }, { status: 404 });
      }

      if (request.method === "GET" && path.length === 2) {
        return Response.json(await assets.list(path[0]));
      }

      if (request.method === "GET" && path.length === 3) {
        const asset = await assets.get(path[2]);
        if (!asset || asset.prospectId !== path[0]) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }

        return new Response(Uint8Array.from(await assets.read(asset)).buffer, {
          headers: {
            "Content-Type": asset.contentType,
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": asset.contentType.startsWith("image/")
              ? "inline"
              : "attachment",
            "Cache-Control": "private, no-store",
          },
        });
      }

      if (request.method === "DELETE" && path.length === 3) {
        const result = await assets.delete(path[0], path[2]);
        if (result === "not-found") {
          return Response.json({ error: "Not found" }, { status: 404 });
        }

        if (result === "in-use") {
          return Response.json(
            { error: "Asset is still in use" },
            { status: 409 },
          );
        }

        return new Response(null, { status: 204 });
      }

      if (request.method === "POST" && path.length === 2) {
        const contentType = request.headers.get("content-type") || "";
        let bytes: Uint8Array;
        let name: string;
        let kind: "logo" | "additional";
        try {
          const body = await boundedBody(request, MAX_ASSET_SIZE + 128 * 1024);
          if (contentType.startsWith("multipart/form-data")) {
            const form = await new Response(body, {
              headers: { "content-type": contentType },
            }).formData();

            const file = form.get("file");
            kind = z.enum(["logo", "additional"]).parse(form.get("kind"));
            if (!(file instanceof File)) throw new Error("Choose a file");
            if (file.size > MAX_ASSET_SIZE) {
              throw new Error("File exceeds 10 MB");
            }

            bytes = new Uint8Array(await file.arrayBuffer());
            name = file.name;
          } else if (contentType.startsWith("application/json")) {
            const input = z
              .object({
                url: z.url().max(2048),
                kind: z.enum(["logo", "additional"]),
              })
              .parse(JSON.parse(body.toString("utf8")));

            ({ bytes, name } = await importPublicFile(input.url));
            kind = input.kind;
          } else throw new Error("Use multipart/form-data or application/json");

          const { assetContentType } = await import("@/lib/prospects/assets");
          const type = assetContentType(bytes);
          if (
            !bytes.length ||
            bytes.length > MAX_ASSET_SIZE ||
            (kind === "logo" && !type?.startsWith("image/"))
          ) {
            throw new Error(
              "Files must be at most 10 MB; logos must be PNG, JPEG, WebP or GIF images",
            );
          }
        } catch (error) {
          return Response.json(
            {
              error: error instanceof Error ? error.message : "Invalid upload",
            },
            { status: 400 },
          );
        }

        const origin = resolveConsoleOrigin(request.headers);
        const base = consoleBasePath(new URL(origin).hostname);
        return Response.json(
          await assets.upload(path[0], kind, name, bytes, `${origin}${base}`),
          { status: 201 },
        );
      }
    }

    if (request.method === "GET" && !path.length) {
      return Response.json(await service.list());
    }

    if (request.method === "GET" && path[0] === "jobs" && path.length === 2) {
      const job = await service.getJob(path[1]);
      return job
        ? Response.json(job)
        : Response.json({ error: "Not found" }, { status: 404 });
    }

    if (
      request.method === "POST" &&
      path[0] === "jobs" &&
      path.length === 3 &&
      path[2] === "cancel"
    ) {
      const result = await service.cancelJob(path[1]);
      if (result === "not-found") {
        return Response.json({ error: "Not found" }, { status: 404 });
      }

      if (result === "finished") {
        return Response.json(
          { error: "Job has already finished" },
          { status: 409 },
        );
      }

      return Response.json({ cancelled: true });
    }

    if (request.method === "GET" && path.length === 1) {
      const demo = await service.getWithLatestJob(path[0]);
      return demo
        ? Response.json(demo)
        : Response.json({ error: "Not found" }, { status: 404 });
    }

    if (request.method === "DELETE" && path.length === 1) {
      const result = await service.delete(path[0]);
      if (result === "not-found") {
        return Response.json({ error: "Not found" }, { status: 404 });
      }

      if (result === "generation-active") {
        return Response.json(
          {
            error:
              "Wait for generation to finish before deleting this prospect",
          },
          { status: 409 },
        );
      }

      return new Response(null, { status: 204 });
    }

    if (request.method === "POST" && !path.length) {
      const { slug, brief, internalLinks } = createSchema.parse(
        await request.json(),
      );

      return Response.json(await service.create(slug, brief, internalLinks), {
        status: 201,
      });
    }

    if (request.method === "PUT" && path.length === 1) {
      const payload = await request.json();
      const { internalLinks } = z
        .object({ internalLinks: prospectInternalLinksSchema.optional() })
        .parse(payload);

      const result = await service.updateBrief(
        path[0],
        prospectDemoBriefSchema.parse(payload),
        internalLinks,
      );

      return Response.json(
        { updated: result.matchedCount === 1 },
        { status: result.matchedCount ? 200 : 404 },
      );
    }

    if (request.method === "PUT" && path.length === 2 && path[1] === "draft") {
      const payload = z
        .object({
          home: z.unknown(),
          booking: z.unknown(),
          brief: prospectDemoBriefSchema,
          revision: z.number().int().nonnegative(),
        })
        .parse(await request.json());

      const { revision, ...draft } = payload;
      const result = await service.saveDraftIfUnchanged(
        path[0],
        revision,
        draft,
      );

      return Response.json(
        { updated: result.matchedCount === 1, revision: revision + 1 },
        { status: result.matchedCount ? 200 : 409 },
      );
    }

    if (
      request.method === "POST" &&
      path.length === 2 &&
      path[1] === "generate"
    ) {
      const { instruction } = z
        .object({ instruction: z.string().max(10000).optional() })
        .parse(await request.json());

      const job = await service.enqueueGeneration(path[0], instruction);

      return Response.json(job, { status: 202 });
    }

    if (
      request.method === "POST" &&
      path.length === 2 &&
      ["publish", "deactivate"].includes(path[1])
    ) {
      const result =
        path[1] === "publish"
          ? await service.publish(path[0])
          : await service.deactivate(path[0]);

      return Response.json(
        { updated: result.matchedCount === 1 },
        { status: result.matchedCount ? 200 : 404 },
      );
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { error: "Invalid input", issues: error.issues },
        { status: 400 },
      );
    }

    if (
      typeof error === "object" &&
      error &&
      "code" in error &&
      error.code === 11000
    ) {
      return Response.json(
        { error: "This subdomain is already in use" },
        { status: 409 },
      );
    }

    console.error("Demo API error", error);
    return Response.json({ error: "Request failed" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
