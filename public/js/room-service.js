import {
  ref,
  get,
  set,
  update,
  remove,
  push,
  onValue,
  onDisconnect,
  runTransaction,
  query,
  orderByChild,
  limitToLast,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';
import { db, configured, ROOMS_ROOT } from './firebase-init.js';
import { formatINR, isOverseas } from './utils.js';

const ROOM_EXPIRY_MS = 24 * 60 * 60 * 1000;
const COMPLETED_ROOM_TTL_MS = 30 * 60 * 1000; // 30 minutes after auction completion
const RESULT_DISPLAY_MS = 4500;
const COORD_LEASE_MS = 10000; // 10s coordinator lease for failover recovery

export const DEFAULT_CATEGORY_ORDER = [
  'Batters',
  'Wicketkeepers',
  'Batting All-rounders',
  'Bowling All-rounders',
  'Fast Bowlers',
  'Spin Bowlers',
  'Emerging IPL Players',
];

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const DEFAULT_ROOM_SETTINGS = {
  teamCount: 6,
  startingPurse: 1000000000, // ₹100 Cr
  minimumSquad: 11,
  maximumSquad: 11,
  overseasLimit: 4,
  bidIncrement: 2500000,     // ₹25 L
  auctionDuration: 12,       // seconds
  categoryOrder: [...DEFAULT_CATEGORY_ORDER],
  reAuctionUnsold: true,
};

function ensureDb() {
  if (!configured || !db) {
    throw new Error('Firebase Realtime Database is not configured yet. Update public/js/firebase-config.js.');
  }
  return db;
}

function roomPath(roomId, sub = '') {
  return `${ROOMS_ROOT}/${roomId}${sub ? `/${sub}` : ''}`;
}

export function generateRoomId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = '';
  for (let i = 0; i < 6; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

async function loadLocalDatasets() {
  const [teamsRes, playersRes] = await Promise.all([
    fetch('./data/teams.json'),
    fetch('./data/players.json'),
  ]);
  if (!teamsRes.ok || !playersRes.ok) {
    throw new Error('Failed to load local teams.json or players.json dataset.');
  }
  return {
    teamsList: await teamsRes.json(),
    playersList: await playersRes.json(),
  };
}

export function normalizeSettings(raw = {}) {
  return {
    teamCount: Math.min(10, Math.max(2, Number(raw.teamCount || DEFAULT_ROOM_SETTINGS.teamCount))),
    startingPurse: Math.max(10000000, Number(raw.startingPurse ?? raw.initialPurse ?? DEFAULT_ROOM_SETTINGS.startingPurse)),
    minimumSquad: Math.max(1, Number(raw.minimumSquad ?? raw.minSquadSize ?? DEFAULT_ROOM_SETTINGS.minimumSquad)),
    maximumSquad: Math.max(1, Number(raw.maximumSquad ?? raw.maxSquadSize ?? DEFAULT_ROOM_SETTINGS.maximumSquad)),
    overseasLimit: Math.max(0, Number(raw.overseasLimit ?? raw.maxOverseas ?? DEFAULT_ROOM_SETTINGS.overseasLimit)),
    bidIncrement: Math.max(100000, Number(raw.bidIncrement ?? DEFAULT_ROOM_SETTINGS.bidIncrement)),
    auctionDuration: Math.min(120, Math.max(5, Number(raw.auctionDuration ?? raw.timerSeconds ?? DEFAULT_ROOM_SETTINGS.auctionDuration))),
    categoryOrder: Array.isArray(raw.categoryOrder) && raw.categoryOrder.length
      ? raw.categoryOrder
      : [...DEFAULT_CATEGORY_ORDER],
    reAuctionUnsold: raw.reAuctionUnsold !== false,
  };
}

export async function logRoomActivity(roomId, type, message) {
  const database = ensureDb();
  await push(ref(database, roomPath(roomId, 'activityLogs')), {
    type,
    message,
    timestamp: Date.now(),
  });
}

/* ---------- Realtime Listeners ---------- */

export function subscribeConnection(callback) {
  if (!configured || !db) {
    callback(false);
    return () => {};
  }
  return onValue(ref(db, '.info/connected'), (snap) => callback(snap.val() === true));
}

export function subscribeServerTimeOffset(callback) {
  if (!configured || !db) {
    callback(0);
    return () => {};
  }
  return onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
    callback(Number(snap.val() || 0));
  });
}

export function subscribeRoom(roomId, callback) {
  if (!configured || !db || !roomId) {
    callback(null);
    return () => {};
  }
  return onValue(ref(db, roomPath(roomId)), (snap) => {
    callback(snap.exists() ? snap.val() : null);
  });
}

export function subscribeBidHistory(roomId, playerId, callback, maxItems = 40) {
  if (!configured || !db || !roomId || !playerId) {
    callback([]);
    return () => {};
  }
  const q = query(
    ref(db, roomPath(roomId, `bidHistory/${playerId}`)),
    orderByChild('timestamp'),
    limitToLast(maxItems)
  );
  return onValue(q, (snap) => {
    const val = snap.val() || {};
    callback(Object.values(val).sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0)));
  });
}

export function attachPresence(roomId, participantId) {
  if (!configured || !db || !roomId || !participantId) return;
  const pRef = ref(db, roomPath(roomId, `participants/${participantId}`));
  const connRef = ref(db, '.info/connected');
  onValue(connRef, (snap) => {
    if (snap.val() === true) {
      update(pRef, { online: true, lastSeen: Date.now() }).catch(() => {});
      onDisconnect(pRef).update({ online: false, lastSeen: Date.now() }).catch(() => {});
    }
  });
}

/**
 * Automatic coordinator lease with failover recovery.
 * Keeps one connected participant responsible for advancing timers smoothly;
 * if they disconnect for >10s, another connected client takes over atomically.
 */
export async function tryClaimCoordinatorLease(roomId, participantId, serverOffsetMs = 0) {
  if (!configured || !db || !roomId || !participantId) return false;
  const serverNow = Date.now() + Number(serverOffsetMs || 0);
  const metaRef = ref(db, roomPath(roomId, 'meta'));
  const tx = await runTransaction(metaRef, (meta) => {
    if (meta === null) return null;
    const expired = !meta.coordinatorLeaseUntil || serverNow > Number(meta.coordinatorLeaseUntil);
    if (!meta.coordinatorId || meta.coordinatorId === participantId || expired) {
      return {
        ...meta,
        coordinatorId: participantId,
        coordinatorLeaseUntil: serverNow + COORD_LEASE_MS,
      };
    }
    return; // another active coordinator holds the lease
  });
  return Boolean(tx.committed && tx.snapshot.val()?.coordinatorId === participantId);
}

/* ---------- Live Room Chat ---------- */

export async function sendChatMessage(roomId, participantId, displayName, teamShort, text) {
  const database = ensureDb();
  const clean = String(text || '').trim().slice(0, 180);
  if (!clean) return;
  await push(ref(database, roomPath(roomId, 'chatMessages')), {
    participantId,
    displayName: String(displayName || 'Player').slice(0, 32),
    teamShort: String(teamShort || '').slice(0, 6),
    text: clean,
    timestamp: Date.now(),
  });
}

/* ---------- Room Creation & Joining ---------- */

export async function createRoom({ participantId, displayName, roomName, selectedTeamIds, settings: rawSettings = {} }) {
  const database = ensureDb();
  const cleanName = String(displayName || '').trim().slice(0, 32);
  const cleanRoomName = String(roomName || '').trim().slice(0, 48) || `${cleanName}'s IPL Arena`;
  if (!cleanName) throw new Error('Please enter your display name.');

  const settings = normalizeSettings(rawSettings);
  if (settings.minimumSquad > settings.maximumSquad) {
    throw new Error('Minimum squad size cannot be greater than maximum squad size.');
  }

  const chosen = Array.isArray(selectedTeamIds) ? [...new Set(selectedTeamIds)] : [];
  if (chosen.length !== settings.teamCount) {
    throw new Error(`Please select exactly ${settings.teamCount} IPL teams (${chosen.length} selected).`);
  }

  let roomId = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateRoomId();
    const existing = await get(ref(database, roomPath(candidate, 'meta')));
    if (!existing.exists()) {
      roomId = candidate;
      break;
    }
  }
  if (!roomId) throw new Error('Could not generate a unique Room ID. Please try again.');

  const { teamsList, playersList } = await loadLocalDatasets();
  const now = Date.now();

  const teamsMap = {};
  for (const tid of chosen) {
    const t = teamsList.find((x) => x.teamId === tid);
    if (!t) continue;
    teamsMap[t.teamId] = {
      ...t,
      ownerId: '',
      ownerName: '',
      initialPurse: settings.startingPurse,
      remainingPurse: settings.startingPurse,
      totalSpent: 0,
      players: {},
    };
  }

  const playersMap = {};
  for (const p of playersList) {
    playersMap[p.playerId] = {
      ...p,
      status: 'AVAILABLE',
    };
  }

  await set(ref(database, roomPath(roomId)), {
    meta: {
      roomId,
      roomName: cleanRoomName,
      ownerId: participantId,
      ownerName: cleanName,
      coordinatorId: participantId,
      coordinatorLeaseUntil: now + COORD_LEASE_MS,
      teamCount: settings.teamCount,
      selectedTeams: chosen,
      status: 'WAITING',
      reAuctionStarted: false,
      activeCategoryIndex: 0,
      createdAt: now,
      updatedAt: now,
      expiresAt: now + ROOM_EXPIRY_MS,
    },
    settings: {
      ...settings,
      selectedTeams: chosen,
      // Keep backward-compatible aliases for older views
      initialPurse: settings.startingPurse,
      minSquadSize: settings.minimumSquad,
      maxSquadSize: settings.maximumSquad,
      maxOverseas: settings.overseasLimit,
      timerSeconds: settings.auctionDuration,
    },
    participants: {
      [participantId]: {
        participantId,
        displayName: cleanName,
        joinedAt: now,
        lastSeen: now,
        online: true,
        ready: false,
        teamId: '',
      },
    },
    teams: teamsMap,
    players: playersMap,
    currentAuction: {
      status: 'IDLE',
      roundNumber: 0,
      category: settings.categoryOrder[0] || 'Marquee',
      biddingEnabled: false,
      playerId: null,
      countdownDeadline: null,
      nextPlayerAt: null,
      updatedAt: now,
      lastResult: null,
    },
  });

  await logRoomActivity(roomId, 'ROOM_CREATED', `${cleanName} created "${cleanRoomName}" (${settings.teamCount} teams).`);
  return { roomId };
}

export async function joinRoom({ participantId, displayName, roomId }) {
  const database = ensureDb();
  const cleanName = String(displayName || '').trim().slice(0, 32);
  const cleanRoomId = String(roomId || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

  if (!cleanName) throw new Error('Please enter your display name.');
  if (cleanRoomId.length !== 6) throw new Error('Please enter a valid 6-character Room ID.');

  const [metaSnap, partsSnap, settingsSnap] = await Promise.all([
    get(ref(database, roomPath(cleanRoomId, 'meta'))),
    get(ref(database, roomPath(cleanRoomId, 'participants'))),
    get(ref(database, roomPath(cleanRoomId, 'settings'))),
  ]);

  if (!metaSnap.exists()) {
    throw new Error(`Room "${cleanRoomId}" does not exist. Check the code and try again.`);
  }
  const meta = metaSnap.val();
  const maxPlayers = Number(meta.teamCount || settingsSnap.val()?.teamCount || 6);

  if (meta.status === 'CLOSED') throw new Error('This room has been closed by the host.');
  if (meta.status === 'COMPLETED') return { roomId: cleanRoomId, redirect: 'results' };
  if (meta.expiresAt && Date.now() > Number(meta.expiresAt)) throw new Error('This room has expired.');

  const parts = partsSnap.val() || {};
  const alreadyJoined = Boolean(parts[participantId]);

  if (!alreadyJoined) {
    if (Object.keys(parts).length >= maxPlayers) {
      throw new Error(`This room is full (${maxPlayers}/${maxPlayers} players joined).`);
    }
    if (meta.status === 'LIVE') {
      throw new Error('This auction has already started.');
    }
    await set(ref(database, roomPath(cleanRoomId, `participants/${participantId}`)), {
      participantId,
      displayName: cleanName,
      joinedAt: Date.now(),
      lastSeen: Date.now(),
      online: true,
      ready: false,
      teamId: '',
    });
    await logRoomActivity(cleanRoomId, 'PLAYER_JOINED', `${cleanName} joined the room.`);
  } else {
    await update(ref(database, roomPath(cleanRoomId, `participants/${participantId}`)), {
      displayName: cleanName,
      online: true,
      lastSeen: Date.now(),
    });
  }

  return {
    roomId: cleanRoomId,
    redirect: meta.status === 'LIVE' ? 'arena' : 'teams',
  };
}

/* ---------- Lobby Operations ---------- */

export async function selectTeam(roomId, participantId, displayName, newTeamId) {
  const database = ensureDb();
  const [metaSnap, pSnap] = await Promise.all([
    get(ref(database, roomPath(roomId, 'meta'))),
    get(ref(database, roomPath(roomId, `participants/${participantId}`))),
  ]);
  if (metaSnap.val()?.status !== 'WAITING') {
    throw new Error('Team selection is locked after the auction starts.');
  }
  if (!pSnap.exists()) throw new Error('Please join this room from the Home page first.');

  const prevTeamId = pSnap.val().teamId || '';
  if (prevTeamId === newTeamId) return;

  let claimError = null;
  const tx = await runTransaction(ref(database, roomPath(roomId, `teams/${newTeamId}/ownerId`)), (currentOwner) => {
    claimError = null;
    if (currentOwner === null) return null;
    if (currentOwner && currentOwner !== '' && currentOwner !== participantId) {
      claimError = 'That team has already been selected by another player.';
      return;
    }
    return participantId;
  });

  if (!tx.committed) throw new Error(claimError || 'That team is already taken.');

  const updates = {};
  updates[roomPath(roomId, `teams/${newTeamId}/ownerName`)] = displayName;
  updates[roomPath(roomId, `participants/${participantId}/teamId`)] = newTeamId;
  if (prevTeamId) {
    updates[roomPath(roomId, `teams/${prevTeamId}/ownerId`)] = '';
    updates[roomPath(roomId, `teams/${prevTeamId}/ownerName`)] = '';
  }
  await update(ref(database), updates);
  await logRoomActivity(roomId, 'TEAM_SELECTED', `${displayName} selected ${newTeamId.toUpperCase()}.`);
}

export async function toggleReady(roomId, participantId, ready) {
  const database = ensureDb();
  const pSnap = await get(ref(database, roomPath(roomId, `participants/${participantId}`)));
  if (!pSnap.exists()) throw new Error('You are not in this room.');
  if (ready && !pSnap.val().teamId) throw new Error('Pick an IPL team before marking yourself Ready.');
  await update(ref(database, roomPath(roomId, `participants/${participantId}`)), {
    ready: Boolean(ready),
    lastSeen: Date.now(),
  });
}

export async function kickParticipant(roomId, targetId) {
  const database = ensureDb();
  const pSnap = await get(ref(database, roomPath(roomId, `participants/${targetId}`)));
  if (!pSnap.exists()) return;
  const target = pSnap.val();
  const updates = {};
  updates[roomPath(roomId, `participants/${targetId}`)] = null;
  if (target.teamId) {
    updates[roomPath(roomId, `teams/${target.teamId}/ownerId`)] = '';
    updates[roomPath(roomId, `teams/${target.teamId}/ownerName`)] = '';
  }
  await update(ref(database), updates);
  await logRoomActivity(roomId, 'PARTICIPANT_REMOVED', `${target.displayName} left the room.`);
}

export async function startAuction(roomId, serverOffsetMs = 0) {
  const database = ensureDb();
  const snap = await get(ref(database, roomPath(roomId)));
  if (!snap.exists()) throw new Error('Room not found.');
  const room = snap.val();
  const required = Number(room.meta?.teamCount || room.settings?.teamCount || 6);
  const participants = Object.values(room.participants || {});

  if (room.meta?.status === 'LIVE') {
    return;
  }
  if (participants.length !== required) {
    throw new Error(`Waiting for all ${required} players to join (${participants.length}/${required}).`);
  }
  if (participants.some((p) => !p.teamId)) {
    throw new Error('Every player must select a unique IPL team before starting.');
  }
  if (new Set(participants.map((p) => p.teamId)).size !== required) {
    throw new Error('Duplicate team selection detected. Each participant must have a unique team.');
  }
  if (participants.some((p) => !p.ready)) {
    throw new Error('All players must mark themselves Ready before starting.');
  }

  const allPlayers = Object.values(room.players || {});
  if (!allPlayers.length) {
    throw new Error('Player database is not loaded in this room.');
  }

  // Atomic WAITING -> STARTING lock to prevent simultaneous startAuction calls
  const startLockTx = await runTransaction(ref(database, roomPath(roomId, 'meta/status')), (s) => {
    if (s === null) return;
    if (s !== 'WAITING') return;
    return 'STARTING';
  });
  if (!startLockTx.committed) {
    throw new Error('Auction is already starting or live.');
  }
  const now = Date.now() + Number(serverOffsetMs || 0);
  const settings = normalizeSettings(room.settings || {});

  // Build a single randomized auctionQueue (each AVAILABLE player appears once, ordered by categoryOrder)
  const queueIds = [];
  const queuedSet = new Set();
  for (const cat of settings.categoryOrder) {
    const inCat = shuffleArray(allPlayers.filter((p) => p.status === 'AVAILABLE' && p.category === cat));
    for (const p of inCat) {
      if (!queuedSet.has(p.playerId)) {
        queuedSet.add(p.playerId);
        queueIds.push(p.playerId);
      }
    }
  }
  for (const p of shuffleArray(allPlayers.filter((p) => p.status === 'AVAILABLE'))) {
    if (!queuedSet.has(p.playerId)) {
      queuedSet.add(p.playerId);
      queueIds.push(p.playerId);
    }
  }

  if (!queueIds.length) throw new Error('No available players found in this room.');
  const firstPickId = queueIds.shift();
  const firstPick = allPlayers.find((p) => p.playerId === firstPickId);
  const activeCategory = firstPick.category || 'Players';
  const activeCategoryIndex = Math.max(0, settings.categoryOrder.indexOf(activeCategory));

  const basePrice = Number(firstPick.basePrice || 2000000);
  const timerSeconds = settings.auctionDuration;
  const startUpdates = {};
  startUpdates[roomPath(roomId, 'meta/status')] = 'LIVE';
  startUpdates[roomPath(roomId, 'meta/startedAt')] = now;
  startUpdates[roomPath(roomId, 'meta/updatedAt')] = now;
  startUpdates[roomPath(roomId, 'meta/activeCategoryIndex')] = activeCategoryIndex;
  startUpdates[roomPath(roomId, 'auctionQueue')] = queueIds;
  startUpdates[roomPath(roomId, `players/${firstPick.playerId}/status`)] = 'LIVE';
  startUpdates[roomPath(roomId, 'currentAuction')] = {
    status: 'LIVE',
    roundNumber: 1,
    category: activeCategory,
    playerId: firstPick.playerId,
    playerName: firstPick.name,
    photoUrl: firstPick.photoUrl || '',
    nationality: firstPick.nationality || firstPick.country || 'India',
    countryFlag: firstPick.countryFlag || '',
    age: firstPick.age || '',
    role: firstPick.role,
    primary_role: firstPick.primary_role || firstPick.role,
    secondary_role: firstPick.secondary_role || '',
    batting_position: firstPick.batting_position || '',
    battingStyle: firstPick.battingStyle || '',
    bowling_type: firstPick.bowling_type || 'None',
    bowlingStyle: firstPick.bowlingStyle || '',
    is_wicketkeeper: Boolean(firstPick.is_wicketkeeper || firstPick.role === 'Wicketkeeper'),
    teams: Array.isArray(firstPick.teams) ? firstPick.teams : [],
    matches: Number(firstPick.matches || 0),
    runs: Number(firstPick.runs || 0),
    wickets: Number(firstPick.wickets || 0),
    isOverseas: isOverseas(firstPick),
    basePrice,
    currentBid: basePrice,
    hasBids: false,
    highestBidTeamId: '',
    highestBidTeamName: '',
    highestBidTeamShortName: '',
    highestBidTeamColor: '',
    highestBidderName: '',
    highestBidderTeamLogo: '',
    bidCount: 0,
    bidIncrement: settings.bidIncrement,
    timerSeconds,
    countdownDeadline: now + timerSeconds * 1000,
    nextPlayerAt: null,
    biddingEnabled: true,
    updatedAt: now,
    lastResult: null,
  };

  try {
    await update(ref(database), startUpdates);
  } catch (err) {
    await set(ref(database, roomPath(roomId, 'meta/status')), 'WAITING').catch(() => {});
    throw err;
  }
  await logRoomActivity(roomId, 'AUCTION_STARTED', `Auction started! First player: [${activeCategory}] ${firstPick.name}.`);
}

export async function cleanupExpiredCompletedRooms(serverOffsetMs = 0) {
  const database = ensureDb();
  const allPlayers = Object.values(room.players || {});
  if (!allPlayers.length) {
    throw new Error('Player database is not loaded in this room.');
  }

  // Atomic WAITING -> STARTING lock to prevent simultaneous startAuction calls
  const startLockTx = await runTransaction(ref(database, roomPath(roomId, 'meta/status')), (s) => {
    if (s === null) return;
    if (s !== 'WAITING') return;
    return 'STARTING';
  });
  if (!startLockTx.committed) {
    throw new Error('Auction is already starting or live.');
  }
  try {
    const snap = await get(ref(database, ROOMS_ROOT));
    if (!snap.exists()) return 0;
    const rooms = snap.val() || {};
    let removed = 0;
    for (const [id, r] of Object.entries(rooms)) {
      const status = r?.meta?.status;
      const expiresAt = Number(r?.meta?.expiresAt || 0);
      if (status === 'COMPLETED' && expiresAt > 0 && now >= expiresAt) {
        await remove(ref(database, roomPath(id)));
        removed++;
      }
    }
    return removed;
  } catch (err) {
    console.warn('[RoomCleanup]', err);
    return 0;
  }
}

export async function closeRoom(roomId) {
  const database = ensureDb();
  await update(ref(database, roomPath(roomId, 'meta')), {
    status: 'CLOSED',
    closedAt: Date.now(),
    updatedAt: Date.now(),
  });
}

/* ---------- Category-Based Automated Auction Engine ---------- */

export function getNextBidAmount(currentAuction, settings) {
  const inc = Number(currentAuction?.bidIncrement || settings?.bidIncrement || DEFAULT_ROOM_SETTINGS.bidIncrement);
  if (!currentAuction || !currentAuction.hasBids) {
    return Number(currentAuction?.basePrice || 0);
  }
  return Number(currentAuction.currentBid || 0) + inc;
}

export async function autoPickNextRandomPlayer(roomId, expectedRound, serverOffsetMs = 0) {
  const database = ensureDb();
  const serverNow = Date.now() + Number(serverOffsetMs || 0);

  const lockTx = await runTransaction(ref(database, roomPath(roomId, 'currentAuction')), (current) => {
    if (current === null) return;
    if (current.status === 'LIVE' && current.playerId) return;
    // Allow recovery if another client got stuck in PICKING for >5 seconds
    const pickingStale = current.status === 'PICKING' && (serverNow - Number(current.updatedAt || 0) > 5000);
    if (current.status === 'PICKING' && !pickingStale) return;
    if (!pickingStale && Number(current.roundNumber || 0) !== Number(expectedRound || 0)) return;
    if (current.status === 'RESULT' && current.nextPlayerAt && serverNow < Number(current.nextPlayerAt)) return;
    return {
      ...current,
      status: 'PICKING',
      biddingEnabled: false,
      updatedAt: serverNow,
    };
  });

  if (!lockTx.committed || !lockTx.snapshot.val()) return false;

  const [playersSnap, settingsSnap, metaSnap, teamsSnap, queueSnap] = await Promise.all([
    get(ref(database, roomPath(roomId, 'players'))),
    get(ref(database, roomPath(roomId, 'settings'))),
    get(ref(database, roomPath(roomId, 'meta'))),
    get(ref(database, roomPath(roomId, 'teams'))),
    get(ref(database, roomPath(roomId, 'auctionQueue'))),
  ]);

  const settings = normalizeSettings(settingsSnap.val() || {});
  const meta = metaSnap.val() || {};
  const playersMap = playersSnap.val() || {};
  const allPlayers = Object.values(playersMap);
  let auctionQueue = Array.isArray(queueSnap.val()) ? [...queueSnap.val()] : Object.values(queueSnap.val() || {});
  const allTeams = Object.values(teamsSnap.val() || {});
  const maxSquad = Number(settings.maximumSquad || 11);
  const maxOs = Number(settings.overseasLimit || 4);

  const nonFullTeams = allTeams.filter((t) => Object.keys(t.players || {}).length < maxSquad);
  if (allTeams.length > 0 && nonFullTeams.length === 0) {
    await update(ref(database), {
      [roomPath(roomId, 'meta/status')]: 'COMPLETED',
      [roomPath(roomId, 'meta/completedAt')]: serverNow,
      [roomPath(roomId, 'meta/expiresAt')]: serverNow + COMPLETED_ROOM_TTL_MS,
      [roomPath(roomId, 'currentAuction/status')]: 'COMPLETED',
      [roomPath(roomId, 'currentAuction/playerId')]: null,
    });
    await logRoomActivity(roomId, 'COMPLETED', `All teams have completed their ${maxSquad}-player squads! Showing final results.`);
    return true;
  }

  const isPlayerEligibleForAnyTeam = (p) => {
    if (allTeams.length === 0) return true;
    const os = isOverseas(p);
    return nonFullTeams.some((t) => {
      const sq = Object.values(t.players || {});
      if (sq.length >= maxSquad) return false;
      if (os && sq.filter((sp) => sp.isOverseas || isOverseas(sp)).length >= maxOs) return false;
      return true;
    });
  };

  // 1. Pick from active category in configured order
  let pick = null;
  let activeCategory = '';
  let activeCategoryIndex = Number(meta.activeCategoryIndex || 0);

  for (let i = activeCategoryIndex; i < settings.categoryOrder.length; i++) {
    const cat = settings.categoryOrder[i];
    const inCat = allPlayers.filter((p) => p.status === 'AVAILABLE' && p.category === cat);
    if (inCat.length) {
      pick = inCat[Math.floor(Math.random() * inCat.length)];
      activeCategory = cat;
      activeCategoryIndex = i;
      break;
    }
  }

  // Fallback: any remaining AVAILABLE player
  if (!pick) {
    const anyAvail = allPlayers.filter((p) => p.status === 'AVAILABLE' && isPlayerEligibleForAnyTeam(p));
    if (anyAvail.length) {
      pick = anyAvail[Math.floor(Math.random() * anyAvail.length)];
      activeCategory = pick.category || 'Players';
    }
  }

  // 2. Unsold player re-auction round (if enabled and not yet run)
  if (!pick && settings.reAuctionUnsold && !meta.reAuctionStarted) {
    const unsold = allPlayers.filter((p) => p.status === 'UNSOLD');
    if (unsold.length) {
      const resetUpdates = {};
      unsold.forEach((p) => {
        resetUpdates[roomPath(roomId, `players/${p.playerId}/status`)] = 'AVAILABLE';
        resetUpdates[roomPath(roomId, `players/${p.playerId}/category`)] = 'Re-Auction';
      });
      resetUpdates[roomPath(roomId, 'meta/reAuctionStarted')] = true;
      await update(ref(database), resetUpdates);
      await logRoomActivity(roomId, 'RE_AUCTION', `Starting Unsold Re-Auction round (${unsold.length} players)!`);

      pick = unsold[Math.floor(Math.random() * unsold.length)];
      activeCategory = 'Re-Auction';
    }
  }

  // 3. Finish auction when no eligible players remain
  if (!pick) {
    const incompleteCount = nonFullTeams.length;
    const msg = incompleteCount > 0
      ? `Warning: ${incompleteCount} team(s) could not complete their ${maxSquad}-player squad due to insufficient eligible players.`
      : 'Auction finished! Showing final results.';
    await update(ref(database), {
      [roomPath(roomId, 'meta/status')]: 'COMPLETED',
      [roomPath(roomId, 'meta/completedAt')]: serverNow,
      [roomPath(roomId, 'meta/expiresAt')]: serverNow + COMPLETED_ROOM_TTL_MS,
      [roomPath(roomId, 'currentAuction/status')]: 'COMPLETED',
      [roomPath(roomId, 'currentAuction/playerId')]: null,
    });
    await logRoomActivity(roomId, 'COMPLETED', msg);
    return true;
  }

  const timerSeconds = settings.auctionDuration;
  const basePrice = Number(pick.basePrice || 2000000);
  const nextRound = Number(expectedRound || 0) + 1;

  const updates = {};
  updates[roomPath(roomId, `players/${pick.playerId}/status`)] = 'LIVE';
  updates[roomPath(roomId, 'meta/activeCategoryIndex')] = activeCategoryIndex;
  updates[roomPath(roomId, 'auctionQueue')] = auctionQueue;
  updates[roomPath(roomId, 'currentAuction')] = {
    status: 'LIVE',
    roundNumber: nextRound,
    category: activeCategory,
    playerId: pick.playerId,
    playerName: pick.name,
    photoUrl: pick.photoUrl || '',
    nationality: pick.nationality || pick.country || 'India',
    countryFlag: pick.countryFlag || '',
    age: pick.age || '',
    role: pick.role,
    primary_role: pick.primary_role || pick.role,
    secondary_role: pick.secondary_role || '',
    batting_position: pick.batting_position || '',
    battingStyle: pick.battingStyle || '',
    bowling_type: pick.bowling_type || 'None',
    bowlingStyle: pick.bowlingStyle || '',
    is_wicketkeeper: Boolean(pick.is_wicketkeeper || pick.role === 'Wicketkeeper'),
    teams: Array.isArray(pick.teams) ? pick.teams : [],
    matches: Number(pick.matches || 0),
    runs: Number(pick.runs || 0),
    wickets: Number(pick.wickets || 0),
    isOverseas: isOverseas(pick),
    basePrice,
    currentBid: basePrice,
    hasBids: false,
    highestBidTeamId: '',
    highestBidTeamName: '',
    highestBidTeamShortName: '',
    highestBidTeamColor: '',
    highestBidderName: '',
    highestBidderTeamLogo: '',
    bidCount: 0,
    bidIncrement: settings.bidIncrement,
    timerSeconds,
    countdownDeadline: serverNow + timerSeconds * 1000,
    nextPlayerAt: null,
    biddingEnabled: true,
    updatedAt: serverNow,
    lastResult: null,
  };
  await update(ref(database), updates);
  await logRoomActivity(roomId, 'PLAYER_LIVE', `[${activeCategory}] ${pick.name} is up for auction! Base: ${formatINR(basePrice)}.`);
  return true;
}

export async function autoFinalizeCurrentPlayer(roomId, expectedPlayerId, serverOffsetMs = 0) {
  const database = ensureDb();
  const currentSnap = await get(ref(database, roomPath(roomId, 'currentAuction')));
  const current = currentSnap.val();
  if (!current || current.status !== 'LIVE' || current.playerId !== expectedPlayerId) return false;

  const serverNow = Date.now() + Number(serverOffsetMs || 0);
  if (current.countdownDeadline && serverNow < Number(current.countdownDeadline)) return false;

  const outcome = current.hasBids && current.highestBidTeamId ? 'SOLD' : 'UNSOLD';

  const lockTx = await runTransaction(ref(database, roomPath(roomId, `players/${expectedPlayerId}/status`)), (s) => {
    if (s === null) return;
    if (s !== 'LIVE') return;
    return outcome;
  });
  if (!lockTx.committed || !lockTx.snapshot.val()) return false;

  const historyRef = push(ref(database, roomPath(roomId, 'auctionHistory')));
  const historyId = historyRef.key;
  const nextPlayerAt = serverNow + RESULT_DISPLAY_MS;

  if (outcome === 'SOLD') {
    const teamId = current.highestBidTeamId;
    const finalPrice = Number(current.currentBid || 0);

    const teamTx = await runTransaction(ref(database, roomPath(roomId, `teams/${teamId}`)), (t) => {
      if (t === null) return;
      const rem = Number(t.remainingPurse || 0);
      if (rem < finalPrice) return;
      if (t.players && t.players[expectedPlayerId]) return;
      const existingSquad = Object.values(t.players || {});
      if (existingSquad.length >= 11) return;
      if (current.isOverseas && existingSquad.filter((p) => p.isOverseas || isOverseas(p)).length >= 4) return;
      const players = { ...(t.players || {}) };
      players[expectedPlayerId] = {
        playerId: expectedPlayerId,
        name: current.playerName,
        role: current.role,
        secondary_role: current.secondary_role || '',
        batting_position: current.batting_position || '',
        bowling_type: current.bowling_type || 'None',
        is_wicketkeeper: Boolean(current.is_wicketkeeper || current.role === 'Wicketkeeper'),
        category: current.category || '',
        nationality: current.nationality,
        age: current.age,
        photoUrl: current.photoUrl || '',
        isOverseas: Boolean(current.isOverseas),
        soldPrice: finalPrice,
        soldAt: serverNow,
      };
      return {
        ...t,
        remainingPurse: rem - finalPrice,
        totalSpent: Number(t.totalSpent || 0) + finalPrice,
        players,
      };
    });

    if (!teamTx.committed || !teamTx.snapshot.val()) {
      await set(ref(database, roomPath(roomId, `players/${expectedPlayerId}/status`)), 'UNSOLD');
    } else {
      const team = teamTx.snapshot.val();
      const updates = {};
      updates[roomPath(roomId, `players/${expectedPlayerId}/soldPrice`)] = finalPrice;
      updates[roomPath(roomId, `players/${expectedPlayerId}/soldToTeamId`)] = teamId;
      updates[roomPath(roomId, `players/${expectedPlayerId}/soldToTeamName`)] = team.name;
      updates[roomPath(roomId, `players/${expectedPlayerId}/soldToTeamShortName`)] = team.shortName;
      updates[roomPath(roomId, `auctionHistory/${historyId}`)] = {
        historyId,
        playerId: expectedPlayerId,
        playerName: current.playerName,
        role: current.role,
        category: current.category || '',
        nationality: current.nationality,
        photoUrl: current.photoUrl || '',
        basePrice: Number(current.basePrice || 0),
        soldPrice: finalPrice,
        status: 'SOLD',
        teamId,
        teamName: team.name,
        teamShortName: team.shortName,
        teamColor: team.color,
        timestamp: serverNow,
      };
      updates[roomPath(roomId, 'currentAuction')] = {
        ...current,
        status: 'RESULT',
        biddingEnabled: false,
        countdownDeadline: null,
        nextPlayerAt,
        updatedAt: serverNow,
        lastResult: {
          outcome: 'SOLD',
          historyId,
          playerId: expectedPlayerId,
          playerName: current.playerName,
          role: current.role,
          nationality: current.nationality,
          photoUrl: current.photoUrl || '',
          soldPrice: finalPrice,
          teamId,
          teamName: team.name,
          teamShortName: team.shortName,
          teamColor: team.color,
          timestamp: serverNow,
        },
      };
      await update(ref(database), updates);
      await logRoomActivity(roomId, 'SOLD', `SOLD! ${current.playerName} sold to ${team.shortName} for ${formatINR(finalPrice)}.`);
      return true;
    }
  }

  // UNSOLD
  const updates = {};
  updates[roomPath(roomId, `auctionHistory/${historyId}`)] = {
    historyId,
    playerId: expectedPlayerId,
    playerName: current.playerName,
    role: current.role,
    category: current.category || '',
    nationality: current.nationality,
    photoUrl: current.photoUrl || '',
    basePrice: Number(current.basePrice || 0),
    soldPrice: 0,
    status: 'UNSOLD',
    teamId: '',
    teamName: '',
    teamShortName: '',
    timestamp: serverNow,
  };
  updates[roomPath(roomId, 'currentAuction')] = {
    ...current,
    status: 'RESULT',
    biddingEnabled: false,
    countdownDeadline: null,
    nextPlayerAt,
    updatedAt: serverNow,
    lastResult: {
      outcome: 'UNSOLD',
      historyId,
      playerId: expectedPlayerId,
      playerName: current.playerName,
      role: current.role,
      nationality: current.nationality,
      photoUrl: current.photoUrl || '',
      basePrice: Number(current.basePrice || 0),
      timestamp: serverNow,
    },
  };
  await update(ref(database), updates);
  await logRoomActivity(roomId, 'UNSOLD', `${current.playerName} went UNSOLD.`);
  return true;
}

export async function placeBid({ roomId, participantId, teamId, expectedPlayerId, amount, serverOffsetMs = 0 }) {
  const database = ensureDb();
  const [settingsSnap, teamSnap] = await Promise.all([
    get(ref(database, roomPath(roomId, 'settings'))),
    get(ref(database, roomPath(roomId, `teams/${teamId}`))),
  ]);

  if (!teamSnap.exists()) throw new Error('Your team was not found.');
  const team = teamSnap.val();
  if (team.ownerId !== participantId) throw new Error('You do not own this team.');

  const settings = normalizeSettings(settingsSnap.val() || {});
  const squad = team.players && typeof team.players === 'object' ? Object.values(team.players) : [];
  if (squad.length >= settings.maximumSquad) {
    throw new Error(`Your squad is already full (${settings.maximumSquad}/${settings.maximumSquad}).`);
  }

  let rejection = null;
  let committedBid = null;
  let livePlayerName = '';
  let wasFirstBid = false;

  const tx = await runTransaction(ref(database, roomPath(roomId, 'currentAuction')), (current) => {
    rejection = null;
    if (current === null) return;
    if (!current.playerId || current.status !== 'LIVE') {
      rejection = 'Bidding is closed for this player.';
      return;
    }
    if (expectedPlayerId && current.playerId !== expectedPlayerId) {
      rejection = 'A new player is already live.';
      return;
    }
    if (!current.biddingEnabled) {
      rejection = 'Bidding is paused.';
      return;
    }
    const serverNow = Date.now() + Number(serverOffsetMs || 0);
    if (current.countdownDeadline && serverNow > Number(current.countdownDeadline)) {
      rejection = 'Time is up! Finalizing result...';
      return;
    }
    if (current.highestBidTeamId === teamId) {
      rejection = 'You already have the highest bid.';
      return;
    }
    if (current.isOverseas && squad.filter((p) => p.isOverseas || isOverseas(p)).length >= settings.overseasLimit) {
      rejection = `Overseas player limit reached (${settings.overseasLimit}/${settings.overseasLimit}).`;
      return;
    }

    const inc = Number(current.bidIncrement || settings.bidIncrement);
    const minBid = current.hasBids ? Number(current.currentBid) + inc : Number(current.basePrice);
    const bidAmount = amount !== undefined && amount !== null ? Number(amount) : minBid;

    if (!Number.isFinite(bidAmount) || bidAmount < minBid) {
      rejection = `Minimum valid bid is ${formatINR(minBid)}.`;
      return;
    }
    if (current.hasBids && (bidAmount - Number(current.currentBid)) % inc !== 0) {
      rejection = `Bid increment must be a multiple of ${formatINR(inc)}.`;
      return;
    }
    if (bidAmount > Number(team.remainingPurse || 0)) {
      rejection = `Insufficient remaining purse (${formatINR(team.remainingPurse)} left).`;
      return;
    }

    wasFirstBid = !current.hasBids;
    committedBid = bidAmount;
    livePlayerName = current.playerName;
    return {
      ...current,
      currentBid: bidAmount,
      hasBids: true,
      highestBidTeamId: teamId,
      highestBidTeamName: team.name,
      highestBidTeamShortName: team.shortName,
      highestBidTeamColor: team.color,
      highestBidderName: team.ownerName || '',
      highestBidderTeamLogo: team.logoUrl || '',
      bidCount: Number(current.bidCount || 0) + 1,
      countdownDeadline: serverNow + settings.auctionDuration * 1000,
      biddingEnabled: true,
      updatedAt: serverNow,
    };
  });

  if (!tx.committed || !tx.snapshot.val()) throw new Error(rejection || 'Another bid arrived first. Try again.');

  try {
    const bidRef = push(ref(database, roomPath(roomId, `bidHistory/${expectedPlayerId}`)));
    await set(bidRef, {
      bidId: bidRef.key,
      playerId: expectedPlayerId,
      playerName: livePlayerName,
      teamId,
      teamName: team.name,
      teamShortName: team.shortName,
      teamColor: team.color,
      bidderName: team.ownerName || '',
      amount: committedBid,
      timestamp: Date.now() + Number(serverOffsetMs || 0),
    });

    await logRoomActivity(
      roomId,
      'BID',
      wasFirstBid
        ? `${team.shortName} placed opening bid of ${formatINR(committedBid)} for ${livePlayerName}.`
        : `${team.shortName} increased the bid to ${formatINR(committedBid)}.`
    );
  } catch (logErr) {
    console.warn('[PlaceBidLog]', logErr);
  }
  return committedBid;
}

export async function finishAuction(roomId) {
  const database = ensureDb();
  const now = Date.now();
  await update(ref(database), {
    [roomPath(roomId, 'meta/status')]: 'COMPLETED',
    [roomPath(roomId, 'meta/completedAt')]: now,
    [roomPath(roomId, 'meta/expiresAt')]: now + COMPLETED_ROOM_TTL_MS,
    [roomPath(roomId, 'meta/updatedAt')]: now,
    [roomPath(roomId, 'currentAuction/status')]: 'COMPLETED',
    [roomPath(roomId, 'currentAuction/biddingEnabled')]: false,
  });
  await logRoomActivity(roomId, 'COMPLETED', 'Auction completed! Showing final results.');
}
