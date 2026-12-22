import { MongoClient } from 'mongodb';

let client = null;
let db = null;
let connected = false;

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || 'ipl_auction';

  if (!uri) {
    console.warn('[Database] MONGODB_URI is not set. Running without active MongoDB connection.');
    connected = false;
    return null;
  }

  try {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    await client.connect();
    await client.db(dbName).command({ ping: 1 });
    db = client.db(dbName);
    connected = true;
    console.info(`[Database] Connected to MongoDB database "${dbName}".`);
    return db;
  } catch (err) {
    connected = false;
    console.error('[Database] Connection failed:', err.message);
    return null;
  }
}

export function getDb() {
  return db;
}

export async function isDatabaseHealthy() {
  if (!client || !db || !connected) return false;
  try {
    await db.command({ ping: 1 });
    return true;
  } catch {
    connected = false;
    return false;
  }
}

export async function closeDatabase() {
  if (client) {
    await client.close();
    client = null;
    db = null;
    connected = false;
    console.info('[Database] MongoDB connection closed.');
  }
}
