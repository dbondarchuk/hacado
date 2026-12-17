import createNextIntlPlugin from "next-intl/plugin";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const withNextIntl = createNextIntlPlugin("./src/i18n.ts");
const demoDomain = process.env.DEMO_BASE_DOMAIN?.trim()
  .toLowerCase()
  .replace(/\.$/, "");

let consoleHostname;
try {
  consoleHostname = process.env.CONSOLE_ORIGIN
    ? new URL(process.env.CONSOLE_ORIGIN).hostname
    : undefined;
} catch {
  // The proxy reports invalid configuration at request time.
}

export default withNextIntl({
  allowedDevOrigins: [
    ...(demoDomain ? [demoDomain, `*.${demoDomain}`] : []),
    ...(consoleHostname ? [consoleHostname] : []),
  ],
  outputFileTracingRoot: join(root, "../.."),
  serverExternalPackages: ["bullmq", "@resvg/resvg-js"],
  experimental: { cpus: 4 },
  turbopack: {
    root: join(root, "../.."),
    rules: {
      // CatalogValue needs a customer organization. Demo sites use the brief.
      "**/packages/page-builder/src/blocks/catalog-value/server-wrapper.tsx": {
        loaders: [join(root, "src/lib/empty-catalog-value-loader.cjs")],
        as: "*.js",
      },
    },
  },
});
