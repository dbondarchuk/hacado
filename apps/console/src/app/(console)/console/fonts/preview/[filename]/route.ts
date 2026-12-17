import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;
  if (!/^[a-z0-9-]+-[0-9a-f]{8}\.png$/.test(filename)) {
    return new Response("Not found", { status: 404 });
  }

  for (const directory of [
    join(process.cwd(), "font-previews"),
    join(process.cwd(), "../admin/public/fonts/preview"),
  ]) {
    try {
      // Preview assets are copied into the image explicitly in the console Dockerfile.
      const bytes = await readFile(
        join(/* turbopackIgnore: true */ directory, filename),
      );

      return new Response(Uint8Array.from(bytes).buffer, {
        headers: {
          "content-type": "image/png",
          "cache-control": "public, max-age=31536000, immutable",
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      /* Try the workspace or packaged preview directory. */
    }
  }

  return new Response("Not found", { status: 404 });
}
