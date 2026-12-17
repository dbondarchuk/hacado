import "./worker-env";

if (!process.env.PROSPECTS_MONGODB_URI) {
  throw new Error(
    "PROSPECTS_MONGODB_URI is required. Configure apps/console/.env or .env.local before starting the worker.",
  );
}

void import("./worker-process");
