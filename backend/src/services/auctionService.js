import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '../config/database.js';
import { getRoomState } from './roomService.js';

const RESULT_DISPLAY_MS = 4500;
const COMPLETED_ROOM_TTL_MS = 30 * 60 * 1000;
const DEFAULT_CATEGORY_ORDER = [
  'Batters',
  'Wicketkeepers',
  'Batting All-rounders',
  'Bowling All-rounders',
  'Fast Bowlers',
  'Spin Bowlers',
  'Emerging IPL Players',
];

let cachedPlayers = null;
function loadPlayersDataset() {
  if (cachedPlayers) return cachedPlayers;
  const playersPath = path.resolve('..', 'frontend', 'data', 'players.json');
  cachedPlayers = JSON.parse(fs.readFileSync(playersPath, 'utf8'));
  return cachedPlayers;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const activeTimers = new Map();

export function clearRoomTimer(roomId) {
  const t = activeTimers.get(roomId);
  if (t) {
    clearTimeout(t);
    activeTimers.delete(roomId);
  }
}

export function scheduleRoomTick(roomId, targetMs, io) {
  clearRoomTimer(roomId);
  const delay = Math.max(50, Number(targetMs || 0) - Date.now());
  const timer = setTimeout(async () => {
    activeTimers.delete(roomId);
    try {
      const db = getDb();
      if (!db) return;
      const room = await db.collection('rooms').findOne({ roomId });
      if (!room || room.status !== 'LIVE' || !room.currentAuction) return;

      const cur = room.currentAuction;
      if (cur.status === 'LIVE' && cur.playerId) {
        if (Date.now() >= Number(cur.countdownDeadline || 0)) {
          const res = await finalizeCurrentPlayer(roomId, cur.playerId);
          if (res) {
            io?.to(roomId).emit('auction:playerResult', res);
            scheduleRoomTick(roomId, res.nextPlayerAt, io);
          }
        } else {
          scheduleRoomTick(roomId, cur.countdownDeadline, io);
        }
      } else if (cur.status === 'RESULT') {
        if (Date.now() >= Number(cur.nextPlayerAt || 0)) {
          const next = await pickNextPlayer(roomId);
          if (next?.completed) {
            io?.to(roomId).emit('auction:completed', next);
          } else if (next?.currentAuction) {
            io?.to(roomId).emit('auction:playerLive', next);
            scheduleRoomTick(roomId, next.currentAuction.countdownDeadline, io);
          }
        } else {
          scheduleRoomTick(roomId, cur.nextPlayerAt, io);
        }
      }
    } catch (err) {
      console.error(`[AuctionTimer:${roomId}]`, err.message);
    }
  }, delay);
  activeTimers.set(roomId, timer);
}

export async function startAuction({ roomId, participantId, isOwner }, io) {
  const db = getDb();
  if (!db) throw Object.assign(new Error('Database unavailable'), { statusCode: 503 });
  if (!isOwner) throw Object.assign(new Error('Only the room host can start the auction.'), { statusCode: 403 });

  const cleanId = String(roomId || '').trim().toUpperCase();
  const participants = await db.collection('participants').find({ roomId: cleanId }).toArray();
  if (participants.length < 2) {
    throw Object.assign(new Error('At least 2 participants are required to start.'), { statusCode: 400 });
  }
  if (participants.some((p) => !p.teamId)) {
    throw Object.assign(new Error('Every participant must select a unique IPL team.'), { statusCode: 400 });
  }
  if (new Set(participants.map((p) => p.teamId)).size !== participants.length) {
    throw Object.assign(new Error('Duplicate team selection detected.'), { statusCode: 409 });
  }
  if (participants.some((p) => !p.ready)) {
    throw Object.assign(new Error('All participants must be Ready before starting.'), { statusCode: 400 });
  }

  const locked = await db.collection('rooms').findOneAndUpdate(
    { roomId: cleanId, status: 'WAITING' },
    { $set: { status: 'STARTING', updatedAt: Date.now() } },
    { returnDocument: 'after' }
  );
  if (!locked) {
    throw Object.assign(new Error('Auction is already starting or live.'), { statusCode: 409 });
  }

  try {
    const playersList = loadPlayersDataset();
    if (!playersList.length) throw new Error('Player database is empty.');

    await db.collection('room_players').deleteMany({ roomId: cleanId });
    await db.collection('room_players').insertMany(
      playersList.map((p) => ({
        roomId: cleanId,
        playerId: p.playerId,
        name: p.name,
        country: p.country,
        role: p.role,
        category: p.category,
        basePrice: Number(p.basePrice || 2000000),
        isOverseas: Boolean(p.isOverseas),
        photoUrl: p.photoUrl || '',
        status: 'AVAILABLE',
      }))
    );

    const queueIds = [];
    const seen = new Set();
    for (const cat of DEFAULT_CATEGORY_ORDER) {
      for (const p of shuffleArray(playersList.filter((x) => x.category === cat))) {
        if (!seen.has(p.playerId)) {
          seen.add(p.playerId);
          queueIds.push(p.playerId);
        }
      }
    }

    const firstId = queueIds.shift();
    const firstPick = playersList.find((p) => p.playerId === firstId);
    const now = Date.now();
    const duration = Number(locked.settings?.auctionDuration || 12);
    const increment = Number(locked.settings?.bidIncrement || 2500000);
    const basePrice = Number(firstPick.basePrice || 2000000);

    const currentAuction = {
      status: 'LIVE',
      roundNumber: 1,
      category: firstPick.category,
      playerId: firstPick.playerId,
      playerName: firstPick.name,
      photoUrl: firstPick.photoUrl || '',
      nationality: firstPick.country,
      role: firstPick.role,
      isOverseas: Boolean(firstPick.isOverseas),
      basePrice,
      currentBid: basePrice,
      hasBids: false,
      highestBidTeamId: '',
      highestBidTeamShortName: '',
      highestBidderName: '',
      bidCount: 0,
      bidIncrement: increment,
      timerSeconds: duration,
      countdownDeadline: now + duration * 1000,
      nextPlayerAt: null,
      lastResult: null,
    };

    await db.collection('room_players').updateOne(
      { roomId: cleanId, playerId: firstPick.playerId },
      { $set: { status: 'LIVE' } }
    );
    await db.collection('rooms').updateOne(
      { roomId: cleanId },
      {
        $set: {
          status: 'LIVE',
          startedAt: now,
          updatedAt: now,
          auctionQueue: queueIds,
          currentAuction,
        },
      }
    );

    scheduleRoomTick(cleanId, currentAuction.countdownDeadline, io);
    const state = await getRoomState(cleanId);
    return { ...state, currentAuction, auctionQueue: queueIds };
  } catch (err) {
    await db.collection('rooms').updateOne({ roomId: cleanId }, { $set: { status: 'WAITING' } });
    throw err;
  }
}

export async function placeBid({ roomId, participantId }) {
  const db = getDb();
  if (!db) throw Object.assign(new Error('Database unavailable'), { statusCode: 503 });

  const cleanId = String(roomId || '').trim().toUpperCase();
  const room = await db.collection('rooms').findOne({ roomId: cleanId });
  if (!room || room.status !== 'LIVE') {
    throw Object.assign(new Error('Auction is not live.'), { statusCode: 409 });
  }
  const cur = room.currentAuction;
  if (!cur || cur.status !== 'LIVE' || !cur.playerId) {
    throw Object.assign(new Error('Bidding is closed for this player.'), { statusCode: 409 });
  }

  const now = Date.now();
  if (now > Number(cur.countdownDeadline || 0)) {
    throw Object.assign(new Error('Time is up! Finalizing result...'), { statusCode: 409 });
  }

  const team = await db.collection('room_teams').findOne({ roomId: cleanId, ownerId: participantId });
  if (!team) throw Object.assign(new Error('You do not own a team in this room.'), { statusCode: 403 });
  if (cur.highestBidTeamId === team.teamId) {
    throw Object.assign(new Error('You already have the highest bid.'), { statusCode: 409 });
  }

  const maxSquad = Number(room.settings?.maximumSquad || 11);
  const maxOs = Number(room.settings?.overseasLimit || 4);
  const squad = Object.values(team.players || {});
  if (squad.length >= maxSquad) {
    throw Object.assign(new Error(`Your squad is already full (${maxSquad}/${maxSquad}).`), { statusCode: 409 });
  }
  if (cur.isOverseas && squad.filter((p) => p.isOverseas).length >= maxOs) {
    throw Object.assign(new Error(`Overseas player limit reached (${maxOs}/${maxOs}).`), { statusCode: 409 });
  }

  const inc = Number(cur.bidIncrement || room.settings?.bidIncrement || 2500000);
  const nextBid = cur.hasBids ? Number(cur.currentBid) + inc : Number(cur.basePrice);
  if (nextBid > Number(team.remainingPurse || 0)) {
    throw Object.assign(new Error('Insufficient remaining purse.'), { statusCode: 409 });
  }

  const duration = Number(room.settings?.auctionDuration || 12);
  const newDeadline = now + duration * 1000;

  const updated = await db.collection('rooms').findOneAndUpdate(
    {
      roomId: cleanId,
      status: 'LIVE',
      'currentAuction.status': 'LIVE',
      'currentAuction.playerId': cur.playerId,
      'currentAuction.bidCount': cur.bidCount,
      'currentAuction.countdownDeadline': { $gte: now },
    },
    {
      $set: {
        'currentAuction.currentBid': nextBid,
        'currentAuction.hasBids': true,
        'currentAuction.highestBidTeamId': team.teamId,
        'currentAuction.highestBidTeamShortName': team.shortName,
        'currentAuction.highestBidderName': team.ownerName,
        'currentAuction.bidCount': Number(cur.bidCount || 0) + 1,
        'currentAuction.countdownDeadline': newDeadline,
        updatedAt: now,
      },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw Object.assign(new Error('Another bid arrived first. Try again.'), { statusCode: 409 });
  }

  await db.collection('bids').insertOne({
    roomId: cleanId,
    playerId: cur.playerId,
    teamId: team.teamId,
    teamShortName: team.shortName,
    amount: nextBid,
    timestamp: now,
  });

  return updated.currentAuction;
}

export async function finalizeCurrentPlayer(roomId, expectedPlayerId) {
  const db = getDb();
  if (!db) return null;

  const room = await db.collection('rooms').findOne({ roomId });
  const cur = room?.currentAuction;
  if (!room || !cur || cur.status !== 'LIVE' || cur.playerId !== expectedPlayerId) return null;

  const outcome = cur.hasBids && cur.highestBidTeamId ? 'SOLD' : 'UNSOLD';
  const lockedPlayer = await db.collection('room_players').findOneAndUpdate(
    { roomId, playerId: expectedPlayerId, status: 'LIVE' },
    { $set: { status: outcome } },
    { returnDocument: 'after' }
  );
  if (!lockedPlayer) return null;

  const now = Date.now();
  const nextPlayerAt = now + RESULT_DISPLAY_MS;
  let finalOutcome = outcome;
  let winningTeam = null;

  if (outcome === 'SOLD') {
    const price = Number(cur.currentBid || 0);
    const team = await db.collection('room_teams').findOne({ roomId, teamId: cur.highestBidTeamId });
    const squad = Object.values(team?.players || {});
    if (
      team &&
      Number(team.remainingPurse || 0) >= price &&
      squad.length < 11 &&
      !(cur.isOverseas && squad.filter((p) => p.isOverseas).length >= 4)
    ) {
      const updatedTeam = await db.collection('room_teams').findOneAndUpdate(
        { roomId, teamId: team.teamId, remainingPurse: { $gte: price } },
        {
          $inc: { remainingPurse: -price, totalSpent: price },
          $set: {
            [`players.${expectedPlayerId}`]: {
              playerId: expectedPlayerId,
              name: cur.playerName,
              role: cur.role,
              isOverseas: Boolean(cur.isOverseas),
              soldPrice: price,
              soldAt: now,
            },
          },
        },
        { returnDocument: 'after' }
      );
      if (updatedTeam) {
        winningTeam = updatedTeam;
      } else {
        finalOutcome = 'UNSOLD';
      }
    } else {
      finalOutcome = 'UNSOLD';
    }
  }

  if (finalOutcome === 'UNSOLD') {
    await db.collection('room_players').updateOne({ roomId, playerId: expectedPlayerId }, { $set: { status: 'UNSOLD' } });
  }

  const lastResult = {
    outcome: finalOutcome,
    playerId: expectedPlayerId,
    playerName: cur.playerName,
    soldPrice: finalOutcome === 'SOLD' ? Number(cur.currentBid || 0) : 0,
    teamId: winningTeam?.teamId || '',
    teamShortName: winningTeam?.shortName || '',
    timestamp: now,
  };

  await db.collection('auction_history').insertOne({ roomId, ...lastResult });
  await db.collection('rooms').updateOne(
    { roomId },
    {
      $set: {
        'currentAuction.status': 'RESULT',
        'currentAuction.countdownDeadline': null,
        'currentAuction.nextPlayerAt': nextPlayerAt,
        'currentAuction.lastResult': lastResult,
        updatedAt: now,
      },
    }
  );

  return { ...lastResult, nextPlayerAt };
}

export async function pickNextPlayer(roomId) {
  const db = getDb();
  if (!db) return null;

  const room = await db.collection('rooms').findOne({ roomId });
  if (!room || room.status !== 'LIVE') return null;

  const teams = await db.collection('room_teams').find({ roomId, ownerId: { $ne: '' } }).toArray();
  const nonFull = teams.filter((t) => Object.keys(t.players || {}).length < 11);
  const now = Date.now();

  if (teams.length > 0 && nonFull.length === 0) {
    await db.collection('rooms').updateOne(
      { roomId },
      {
        $set: {
          status: 'COMPLETED',
          completedAt: now,
          expiresAt: new Date(now + COMPLETED_ROOM_TTL_MS),
          'currentAuction.status': 'COMPLETED',
          'currentAuction.playerId': null,
        },
      }
    );
    return { completed: true };
  }

  const queue = Array.isArray(room.auctionQueue) ? [...room.auctionQueue] : [];
  const availPlayers = await db.collection('room_players').find({ roomId, status: 'AVAILABLE' }).toArray();
  const availMap = new Map(availPlayers.map((p) => [p.playerId, p]));

  let pick = null;
  while (queue.length > 0) {
    const pid = queue.shift();
    const cand = availMap.get(pid);
    if (cand) {
      pick = cand;
      break;
    }
  }

  if (!pick) {
    await db.collection('rooms').updateOne(
      { roomId },
      {
        $set: {
          status: 'COMPLETED',
          completedAt: now,
          expiresAt: new Date(now + COMPLETED_ROOM_TTL_MS),
          'currentAuction.status': 'COMPLETED',
          'currentAuction.playerId': null,
        },
      }
    );
    return { completed: true };
  }

  const duration = Number(room.settings?.auctionDuration || 12);
  const increment = Number(room.settings?.bidIncrement || 2500000);
  const basePrice = Number(pick.basePrice || 2000000);
  const currentAuction = {
    status: 'LIVE',
    roundNumber: Number(room.currentAuction?.roundNumber || 1) + 1,
    category: pick.category,
    playerId: pick.playerId,
    playerName: pick.name,
    photoUrl: pick.photoUrl || '',
    nationality: pick.country,
    role: pick.role,
    isOverseas: Boolean(pick.isOverseas),
    basePrice,
    currentBid: basePrice,
    hasBids: false,
    highestBidTeamId: '',
    highestBidTeamShortName: '',
    highestBidderName: '',
    bidCount: 0,
    bidIncrement: increment,
    timerSeconds: duration,
    countdownDeadline: now + duration * 1000,
    nextPlayerAt: null,
    lastResult: null,
  };

  await db.collection('room_players').updateOne({ roomId, playerId: pick.playerId }, { $set: { status: 'LIVE' } });
  await db.collection('rooms').updateOne(
    { roomId },
    { $set: { auctionQueue: queue, currentAuction, updatedAt: now } }
  );

  return { currentAuction, auctionQueue: queue };
}

export async function recoverActiveAuctions(io) {
  const db = getDb();
  if (!db) return;
  const liveRooms = await db.collection('rooms').find({ status: 'LIVE' }).toArray();
  for (const r of liveRooms) {
    const cur = r.currentAuction;
    if (cur?.status === 'LIVE' && cur.countdownDeadline) {
      scheduleRoomTick(r.roomId, cur.countdownDeadline, io);
    } else if (cur?.status === 'RESULT' && cur.nextPlayerAt) {
      scheduleRoomTick(r.roomId, cur.nextPlayerAt, io);
    }
  }
  if (liveRooms.length) {
    console.info(`[AuctionRecovery] Recovered ${liveRooms.length} live auction(s).`);
  }
}
