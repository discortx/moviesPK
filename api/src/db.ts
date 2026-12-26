import { MongoClient, type Db } from "mongodb";

// Vercel can reuse the same process for many requests, so we keep one connection.
let client: MongoClient | null = null;

export async function getDb(): Promise<Db> {
  if (client === null) {
    const uri = process.env.MONGODB_URI_API;
    if (!uri) throw new Error("MONGODB_URI_API is not set");
    // The driver connects by itself on the first query, and reconnects after a failure.
    client = new MongoClient(uri, {
      maxPoolSize: 5,
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 5_000,
    });
  }

  const name = process.env.MONGODB_DB;
  if (!name) throw new Error("MONGODB_DB is not set");
  return client.db(name);
}

export async function closeDb(): Promise<void> {
  await client?.close();
  client = null;
}
