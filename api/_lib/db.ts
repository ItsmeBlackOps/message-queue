import { MongoClient, Db, Collection } from "mongodb";

let cachedClient: MongoClient | null = null;

export async function getDb(): Promise<Db> {
  if (!cachedClient) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI environment variable is not set");
    cachedClient = new MongoClient(uri, {
      maxPoolSize: 3,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 10000,
    });
    await cachedClient.connect();
  }
  return cachedClient.db("interviewSupport");
}

export async function getQueueCollection(): Promise<Collection> {
  const db = await getDb();
  return db.collection("messageQueue");
}
