import { MongoClient } from "mongodb";

let client: MongoClient | undefined;

/** Authentication has its own connection settings, independent of prospect storage. */
export async function authDatabase() {
  const uri = process.env.CONSOLE_AUTH_MONGODB_URI;
  if (!uri) throw new Error("CONSOLE_AUTH_MONGODB_URI is required");

  client ??= new MongoClient(uri, { appName: "hacado-console-auth" });
  await client.connect();
  return client.db(process.env.CONSOLE_AUTH_MONGODB_DB || "hacado_console", {
    ignoreUndefined: true,
  });
}
