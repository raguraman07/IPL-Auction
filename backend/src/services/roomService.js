import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDb } from '../config/database.js';
import { issueGuestToken } from '../utils/session.js';

const ROOM_EXPIRY_MS = 24 * 60 * 60 * 1000;
const MAX_PARTICIPANTS = 10;

let cachedTeams = null;
function loadTeamsDataset() {
  if (cachedTeams) return cachedTeams;
  const teamsPath = path.resolve('..', 'frontend', 'data', 'teams.json');
  cachedTeams = JSON.parse(fs.readFileSync(teamsPath, 'utf8'));
  return cachedTeams;
}

export function generateRoomId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = '';
  for (let i = 0; i < 6; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

export function generateParticipantId() {
  return `guest_${crypto.randomBytes(8).toString('hex')}`;
}

export async function getRoomState(roomId) {
  const db = getDb();
  if (!db) throw Object.assign(new Error('Database unavailable'), { statusCode: 503 });

  const cleanId = String(roomId || '').trim().toUpperCase();
  const room = await db.collection('rooms').findOne({ roomId: cleanId });
  if (!room) return null;
  if (room.expiresAt && new Date(room.expiresAt).getTime() <= Date.now()) {
    return null;
  }

  const [partDocs, teamDocs] = await Promise.all([
    db.collection('participants').find({ roomId: cleanId }).toArray(),
    db.collection('room_teams').find({ roomId: cleanId }).toArray(),
  ]);

  const participants = {};
  for (const p of partDocs) {
    participants[p.participantId] = {
      participantId: p.participantId,
      displayName: p.displayName,
      teamId: p.teamId || '',
      ready: Boolean(p.ready),
      online: Boolean(p.online),
      joinedAt: p.joinedAt,
    };
  }

  const teams = {};
  for (const t of teamDocs) {
    teams[t.teamId] = {
      teamId: t.teamId,
      name: t.name,
      shortName: t.shortName,
      color: t.color,
      logoUrl: t.logoUrl,
      ownerId: t.ownerId || '',
      ownerName: t.ownerName || '',
      initialPurse: t.initialPurse,
      remainingPurse: t.remainingPurse,
      totalSpent: t.totalSpent || 0,
      players: t.players || {},
    };
  }

  return {
    meta: {
      roomId: room.roomId,
      roomName: room.roomName,
      ownerId: room.ownerId,
      ownerName: room.ownerName,
      teamCount: room.teamCount,
      status: room.status,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
      expiresAt: room.expiresAt ? new Date(room.expiresAt).getTime() : null,
    },
    settings: room.settings,
    participants,
    teams,
  };
}

export async function createRoom({ displayName, roomName, settings: rawSettings = {} }) {
  const db = getDb();
  if (!db) throw Object.assign(new Error('Database unavailable'), { statusCode: 503 });

  const cleanName = String(displayName || '').trim().slice(0, 32);
  if (!cleanName) throw Object.assign(new Error('Please enter your display name.'), { statusCode: 400 });
  const cleanRoomName = String(roomName || '').trim().slice(0, 48) || `${cleanName}'s IPL Arena`;

  let roomId = '';
  for (let i = 0; i < 6; i++) {
    const candidate = generateRoomId();
    const exists = await db.collection('rooms').findOne({ roomId: candidate }, { projection: { _id: 1 } });
    if (!exists) {
      roomId = candidate;
      break;
    }
  }
  if (!roomId) throw Object.assign(new Error('Could not generate a unique Room ID.'), { statusCode: 500 });

  const participantId = generateParticipantId();
  const now = Date.now();
  const startingPurse = Number(rawSettings.startingPurse) || 1000000000;
  const bidIncrement = Number(rawSettings.bidIncrement) || 2500000;
  const auctionDuration = Math.min(120, Math.max(5, Number(rawSettings.auctionDuration) || 12));

  const teamsList = loadTeamsDataset();
  const roomDoc = {
    roomId,
    roomName: cleanRoomName,
    ownerId: participantId,
    ownerName: cleanName,
    teamCount: MAX_PARTICIPANTS,
    status: 'WAITING',
    settings: {
      teamCount: MAX_PARTICIPANTS,
      startingPurse,
      bidIncrement,
      auctionDuration,
      minimumSquad: 11,
      maximumSquad: 11,
      overseasLimit: 4,
      reAuctionUnsold: rawSettings.reAuctionUnsold !== false,
    },
    createdAt: now,
    updatedAt: now,
    expiresAt: new Date(now + ROOM_EXPIRY_MS),
  };

  await db.collection('rooms').insertOne(roomDoc);
  await db.collection('participants').insertOne({
    roomId,
    participantId,
    displayName: cleanName,
    teamId: '',
    ready: false,
    online: true,
    isOwner: true,
    joinedAt: now,
  });

  await db.collection('room_teams').insertMany(
    teamsList.map((t) => ({
      roomId,
      teamId: t.teamId,
      name: t.name,
      shortName: t.shortName,
      color: t.color,
      logoUrl: t.logoUrl,
      ownerId: '',
      ownerName: '',
      initialPurse: startingPurse,
      remainingPurse: startingPurse,
      totalSpent: 0,
      players: {},
    }))
  );

  const token = issueGuestToken({ roomId, participantId, isOwner: true });
  const room = await getRoomState(roomId);
  return { roomId, participantId, token, room };
}

export async function joinRoom({ roomId, displayName }) {
  const db = getDb();
  if (!db) throw Object.assign(new Error('Database unavailable'), { statusCode: 503 });

  const cleanId = String(roomId || '').trim().toUpperCase();
  const cleanName = String(displayName || '').trim().slice(0, 32);
  if (!cleanId || cleanId.length !== 6) {
    throw Object.assign(new Error('Please enter a valid 6-character Room ID.'), { statusCode: 400 });
  }
  if (!cleanName) {
    throw Object.assign(new Error('Please enter your display name.'), { statusCode: 400 });
  }

  const room = await db.collection('rooms').findOne({ roomId: cleanId });
  if (!room || (room.expiresAt && new Date(room.expiresAt).getTime() <= Date.now())) {
    throw Object.assign(new Error('Room not found or has expired.'), { statusCode: 404 });
  }
  if (room.status !== 'WAITING') {
    throw Object.assign(new Error('This auction has already started.'), { statusCode: 409 });
  }

  const count = await db.collection('participants').countDocuments({ roomId: cleanId });
  if (count >= MAX_PARTICIPANTS) {
    throw Object.assign(new Error('Room is full. Maximum 10 participants allowed.'), { statusCode: 409 });
  }

  const participantId = generateParticipantId();
  const now = Date.now();
  await db.collection('participants').insertOne({
    roomId: cleanId,
    participantId,
    displayName: cleanName,
    teamId: '',
    ready: false,
    online: true,
    isOwner: false,
    joinedAt: now,
  });

  const token = issueGuestToken({ roomId: cleanId, participantId, isOwner: false });
  const state = await getRoomState(cleanId);
  return { roomId: cleanId, participantId, token, room: state };
}

export async function selectTeam({ roomId, participantId, teamId }) {
  const db = getDb();
  if (!db) throw Object.assign(new Error('Database unavailable'), { statusCode: 503 });

  const cleanId = String(roomId || '').trim().toUpperCase();
  const room = await db.collection('rooms').findOne({ roomId: cleanId });
  if (!room) throw Object.assign(new Error('Room not found.'), { statusCode: 404 });
  if (room.status !== 'WAITING') {
    throw Object.assign(new Error('Cannot change teams after the auction has started.'), { statusCode: 409 });
  }

  const participant = await db.collection('participants').findOne({ roomId: cleanId, participantId });
  if (!participant) throw Object.assign(new Error('Participant not found in this room.'), { statusCode: 404 });

  // Atomic claim: only succeed if team is unoccupied OR already owned by this participant
  const claimed = await db.collection('room_teams').findOneAndUpdate(
    {
      roomId: cleanId,
      teamId,
      $or: [{ ownerId: '' }, { ownerId: participantId }],
    },
    {
      $set: {
        ownerId: participantId,
        ownerName: participant.displayName,
      },
    },
    { returnDocument: 'after' }
  );

  if (!claimed) {
    throw Object.assign(new Error('That team is already taken by another player.'), { statusCode: 409 });
  }

  // Release any previous team owned by this participant
  await db.collection('room_teams').updateMany(
    { roomId: cleanId, ownerId: participantId, teamId: { $ne: teamId } },
    { $set: { ownerId: '', ownerName: '' } }
  );

  await db.collection('participants').updateOne(
    { roomId: cleanId, participantId },
    { $set: { teamId, ready: false } }
  );

  return getRoomState(cleanId);
}

export async function setReady({ roomId, participantId, ready }) {
  const db = getDb();
  if (!db) throw Object.assign(new Error('Database unavailable'), { statusCode: 503 });

  const cleanId = String(roomId || '').trim().toUpperCase();
  const participant = await db.collection('participants').findOne({ roomId: cleanId, participantId });
  if (!participant) throw Object.assign(new Error('Participant not found in this room.'), { statusCode: 404 });
  if (ready && !participant.teamId) {
    throw Object.assign(new Error('Please select an IPL team before marking yourself Ready.'), { statusCode: 400 });
  }

  await db.collection('participants').updateOne(
    { roomId: cleanId, participantId },
    { $set: { ready: Boolean(ready) } }
  );

  return getRoomState(cleanId);
}
