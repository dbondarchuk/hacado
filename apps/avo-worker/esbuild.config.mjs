import { build, context } from "esbuild";

const options = {
  entryPoints: ["src/index.ts"],
  bundle: true,
  alias: { "lucide-react/dynamic": "lucide-react/dynamic.mjs" },
  platform: "node",
  target: "node22",
  format: "cjs",
  outdir: "dist",
  loader: {
    ".css": "empty",
    ".scss": "empty",
    ".sass": "empty",
    ".less": "empty",
  },
  external: [
    "playwright",
    "playwright-core",
    "@resvg/resvg-js",
    "sharp",
    "next/navigation",
    "next/image",
    "next/link",
  ],
};

if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
