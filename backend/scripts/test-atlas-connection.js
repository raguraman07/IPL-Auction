import 'dotenv/config';
import { MongoClient } from 'mongodb';

async function main() {
  console.info('Node.js:', process.version);
  console.info('OpenSSL:', process.versions.openssl);

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || 'ipl_auction';
  if (!uri) {
    console.error('MONGODB_URI is not set in .env');
    process.exit(1);
  }
  console.info('URI scheme:', uri.startsWith('mongodb+srv://') ? 'mongodb+srv://' : 'mongodb://');

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const res = await client.db(dbName).command({ ping: 1 });
    console.info('MongoDB ping succeeded:', JSON.stringify(res));
  } catch (err) {
    console.error('MongoDB connection error:', err.name, '-', err.message);
    process.exitCode = 1;
  } finally {
    await client.close().catch(() => {});
  }
}

main();
