import { authorizeRequest } from "@/lib/access";
import { resolveConsoleOrigin } from "@/lib/auth";
import { generateOutreach, outreachRequestSchema } from "@/lib/outreach";
import { consoleBasePath } from "@/lib/paths";
import {
  getProspectAssetsService,
  MAX_ASSET_SIZE,
} from "@/lib/prospects/assets";
import { importPublicFile } from "@/lib/prospects/import-file";
import { getProspectRecordsService } from "@/lib/prospects/records";
import { getProspectsService } from "@/lib/prospects/service";
import { getProspectServicesService } from "@/lib/prospects/services";
import {
  prospectDemoSettingsSchema,
  prospectDemoSlugSchema,
  prospectInputSchema,
  prospectPatchSchema,
  prospectServiceInputSchema,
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

async function handle(request: Request, context: Context) {
  const authorization = await authorizeRequest(request);
  if (!authorization) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const path = (await context.params).path ?? [];
  try {
    const service = await getProspectRecordsService();
    if (
      request.method === "POST" &&
      path.length === 3 &&
      path[1] === "outreach" &&
      path[2] === "generate"
    ) {
      const prospect = await service.get(path[0]);
      if (!prospect || prospect.deleting) {
        return Response.json({ error: "Not found" }, { status: 404 });
      }

      const input = outreachRequestSchema.parse(await request.json());
      try {
        return Response.json(
          await generateOutreach(input, { signal: request.signal }),
        );
      } catch (error) {
        console.error(
          "Outreach generation failed",
          error instanceof Error ? error.name : "unknown",
        );

        return Response.json(
          { error: "Avo could not generate a message. Please try again." },
          { status: 502 },
        );
      }
    }

    if (
      path[0] &&
      path[1] === "assets" &&
      (path.length === 2 || path.length === 3)
    ) {
      const assets = await getProspectAssetsService();
      const prospect = await service.get(path[0]);
      if (!prospect || prospect.deleting) {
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

      if (
        (request.method === "PUT" || request.method === "PATCH") &&
        path.length === 3
      ) {
        const input = z
          .object({ name: z.string().trim().min(1).max(200) })
          .strict()
          .parse(await request.json());

        const updated = await assets.rename(path[0], path[2], input.name);
        return updated
          ? Response.json({ updated: true })
          : Response.json({ error: "Not found" }, { status: 404 });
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

    if (request.method === "POST" && !path.length) {
      return Response.json(
        await service.create(prospectInputSchema.parse(await request.json())),
        { status: 201 },
      );
    }

    if (request.method === "GET" && path.length === 1) {
      const prospect = await service.get(path[0]);
      return prospect
        ? Response.json(prospect)
        : Response.json({ error: "Not found" }, { status: 404 });
    }

    if (request.method === "PUT" && path.length === 1) {
      const updated = await service.update(
        path[0],
        prospectInputSchema.parse(await request.json()),
      );

      return Response.json({ updated }, { status: updated ? 200 : 404 });
    }

    if (request.method === "PATCH" && path.length === 1) {
      const updated = await service.patch(
        path[0],
        prospectPatchSchema.parse(await request.json()),
      );

      return Response.json({ updated }, { status: updated ? 200 : 404 });
    }

    if (
      path[0] &&
      path[1] === "services" &&
      (path.length === 2 || path.length === 3)
    ) {
      const prospect = await service.get(path[0]);
      if (!prospect || prospect.deleting) {
        return Response.json({ error: "Not found" }, { status: 404 });
      }

      const services = await getProspectServicesService();
      if (path.length === 2 && request.method === "GET") {
        return Response.json(await services.list(path[0]));
      }

      if (path.length === 2 && request.method === "POST") {
        const created = await services.create(path[0], await request.json());
        return created
          ? Response.json(created, { status: 201 })
          : Response.json({ error: "Not found" }, { status: 404 });
      }

      if (path.length === 2 && request.method === "PUT") {
        const input = z
          .object({ services: z.array(prospectServiceInputSchema).max(50) })
          .strict()
          .parse(await request.json());

        const updated = await services.replace(path[0], input.services);
        return updated
          ? Response.json(await services.list(path[0]))
          : Response.json({ error: "Not found" }, { status: 404 });
      }

      if (path.length === 3 && request.method === "GET") {
        const item = (await services.list(path[0])).find(
          (service) => service._id === path[2],
        );

        return item
          ? Response.json(item)
          : Response.json({ error: "Not found" }, { status: 404 });
      }

      if (
        path.length === 3 &&
        (request.method === "PUT" || request.method === "PATCH")
      ) {
        const updated = await services.update(
          path[0],
          path[2],
          await request.json(),
          request.method === "PATCH",
        );

        return updated
          ? Response.json({ updated: true })
          : Response.json({ error: "Not found" }, { status: 404 });
      }

      if (path.length === 3 && request.method === "DELETE") {
        const deleted = await services.delete(path[0], path[2]);
        return deleted
          ? new Response(null, { status: 204 })
          : Response.json({ error: "Not found" }, { status: 404 });
      }
    }

    if (path.length === 2 && path[1] === "demos") {
      if (!(await service.get(path[0]))) {
        return Response.json({ error: "Not found" }, { status: 404 });
      }

      if (request.method === "GET") {
        return Response.json(
          await (await getProspectsService()).listForProspect(path[0]),
        );
      }

      if (request.method === "POST") {
        const input = z
          .object({
            slug: prospectDemoSlugSchema,
            settings: prospectDemoSettingsSchema.default({}),
          })
          .strict()
          .parse(await request.json());

        const demo = await service.createDemo(
          path[0],
          input.slug,
          input.settings,
        );

        return demo
          ? Response.json(demo, { status: 201 })
          : Response.json(
              { error: "Prospect not found or being deleted" },
              { status: 404 },
            );
      }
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
              "Cancel active demo generation before deleting this prospect.",
          },
          { status: 409 },
        );
      }

      return Response.json({ deleted: true });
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
      error instanceof Error &&
      (error.message ===
        "Keep at least one service while this prospect has demos" ||
        error.message === "Services changed concurrently; retry the request")
    ) {
      return Response.json({ error: error.message }, { status: 409 });
    }

    if (
      error instanceof Error &&
      (error.message === "Invalid or duplicate service ID" ||
        error.message === "A prospect can have at most 50 services")
    ) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return Response.json(
        { error: "Subdomain already in use" },
        { status: 409 },
      );
    }

    console.error("Prospect API error", error);
    return Response.json({ error: "Request failed" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
export const PATCH = handle;
