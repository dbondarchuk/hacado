import { getProspectAssetsService } from "@/lib/prospects/assets";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return new Response("Not found", { status: 404 });
  }

  const assets = await getProspectAssetsService();
  const asset = await assets.get(id);
  if (!asset?.contentType.startsWith("image/")) {
    return new Response("Not found", { status: 404 });
  }

  try {
    return new Response(Uint8Array.from(await assets.read(asset)).buffer, {
      headers: {
        "Content-Type": asset.contentType,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
