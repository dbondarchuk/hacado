import { loadEnvConfig } from "@next/env";

// Match Next.js environment loading before the worker imports its dependencies.
loadEnvConfig(
  process.cwd(),
  process.env.NODE_ENV !== "production",
  console,
  true,
);
