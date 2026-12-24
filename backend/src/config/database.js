import { MongoClient } from 'mongodb';

let client = null;
let db = null;
let connected = false;
let connectPromise = null;

export async function connectDatabase() {
  if (connected && db) return db;
  if (connectPromise) return connectPromise;

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || 'ipl_auction';

  if (!uri) {
    console.warn('[Database] MONGODB_URI is not set. Running without active MongoDB connection.');
    connected = false;
    return null;
  }

  connectPromise = (async () => {
    try {
      client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 8000,
      });
      await client.connect();
      await client.db(dbName).command({ ping: 1 });
      db = client.db(dbName);
      connected = true;
      console.info(`[Database] Connected to MongoDB database "${dbName}".`);
      return db;
    } catch (err) {
      connected = false;
      console.error('[Database] Connection failed:', err.name, '-', err.message);
      return null;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

export function getDb() {
  return db;
}

export async function isDatabaseHealthy() {
  if (!client || !db || !connected) {
    await connectDatabase();
  }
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
