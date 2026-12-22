import { getDb } from './database.js';

export async function ensureRoomIndexes() {
  const db = getDb();
  if (!db) return;

  await Promise.all([
    db.collection('rooms').createIndex({ roomId: 1 }, { unique: true }),
    db.collection('rooms').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('participants').createIndex({ roomId: 1, participantId: 1 }, { unique: true }),
    db.collection('room_teams').createIndex({ roomId: 1, teamId: 1 }, { unique: true }),
  ]);
  console.info('[Database] Room indexes ensured.');
}
