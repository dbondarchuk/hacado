import { isSearchIndexableDocsPath } from "@/lib/search-indexing";
import type { MetadataRoute } from "next";
import { generateStaticParamsFor } from "nextra/pages";
import { stat } from "node:fs/promises";
import path from "node:path";

const getDocsRoutes = generateStaticParamsFor("mdxPath");

async function getLastModified(segments: string[]): Promise<Date | undefined> {
  const base = path.join(process.cwd(), "content", ...segments);
  const candidates = segments.length
    ? [
        `${base}.md`,
        `${base}.mdx`,
        path.join(base, "index.md"),
        path.join(base, "index.mdx"),
      ]
    : [path.join(base, "index.md"), path.join(base, "index.mdx")];

  for (const candidate of candidates) {
    try {
      return (await stat(candidate)).mtime;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = await getDocsRoutes();
  const pages = await Promise.all(
    routes.map(async ({ mdxPath }) => {
      const segments = Array.isArray(mdxPath) ? mdxPath.filter(Boolean) : [];
      const pathname = segments.length
        ? `/docs/${segments.join("/")}`
        : "/docs";
      return { pathname, lastModified: await getLastModified(segments) };
    }),
  );

  return [
    {
      url: "https://docs.hacado.com/",
      lastModified: (await stat(path.join(process.cwd(), "app/page.tsx")))
        .mtime,
    },
    ...pages
      .filter(({ pathname }) => isSearchIndexableDocsPath(pathname))
      .map(({ pathname, lastModified }) => ({
        url: `https://docs.hacado.com${pathname}`,
        lastModified,
      })),
  ];
}
