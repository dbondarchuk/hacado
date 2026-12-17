import { MongoClient } from "mongodb";

let client: MongoClient | undefined;

/** Dedicated configuration for prospect data; never uses the main Hacado database. */
export async function prospectsDatabase() {
  const uri = process.env.PROSPECTS_MONGODB_URI;
  if (!uri) throw new Error("PROSPECTS_MONGODB_URI is required");

  client ??= new MongoClient(uri, { appName: "hacado-console-prospects" });
  await client.connect();
  return client.db(process.env.PROSPECTS_MONGODB_DB || "hacado_console", {
    ignoreUndefined: true,
  });
}

export async function closeProspectsDatabase() {
  const current = client;
  client = undefined;
  await current?.close();
}
