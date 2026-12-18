import { isAuthorized } from "@/lib/access";
import { getProspectsService } from "@/lib/prospects/service";
import { prospectDemoSettingsSchema, prospectSiteSchema } from "@/lib/types";
import { z } from "zod";

type Context = { params: Promise<{ path?: string[] }> };

async function handle(request: Request, context: Context) {
  if (!(await isAuthorized(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const path = (await context.params).path ?? [];
  const service = await getProspectsService();
  try {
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
            error: "Wait for generation to finish before deleting this demo",
          },
          { status: 409 },
        );
      }

      return new Response(null, { status: 204 });
    }

    if (request.method === "PUT" && path.length === 1) {
      const payload = await request.json();
      const result = await service.updateSettings(
        path[0],
        prospectDemoSettingsSchema.parse(payload),
      );

      return Response.json(
        { updated: result.matchedCount === 1 },
        { status: result.matchedCount ? 200 : 404 },
      );
    }

    if (
      request.method === "DELETE" &&
      path.length === 2 &&
      path[1] === "draft"
    ) {
      const result = await service.discardDraft(path[0]);
      if (result === "not-found" || result === "no-draft") {
        return Response.json(
          {
            error:
              result === "not-found" ? "Demo not found" : "No draft to discard",
          },
          { status: 404 },
        );
      }

      if (result === "generation-active" || result === "changed") {
        return Response.json(
          {
            error:
              result === "generation-active"
                ? "Cancel or wait for generation before discarding the draft"
                : "The demo changed; refresh and try again",
          },
          { status: 409 },
        );
      }

      return new Response(null, { status: 204 });
    }

    if (request.method === "PUT" && path.length === 2 && path[1] === "draft") {
      const payload = z
        .object({
          home: z.unknown(),
          booking: z.unknown(),
          prospect: prospectSiteSchema,
          settings: prospectDemoSettingsSchema,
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
