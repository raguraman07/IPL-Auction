/**
 * Backend API + Socket.IO Client for IPL Auction Arena (Phase 4)
 * Connects to Node.js + Express + Socket.IO + MongoDB Atlas backend.
 */
import { BACKEND_URL } from './config.js';
export { BACKEND_URL };

const SESSION_KEY_PREFIX = 'ipl_arena_session_';

export function saveGuestSession(roomId, { token, participantId }) {
  if (!roomId || !token) return;
  sessionStorage.setItem(
    `${SESSION_KEY_PREFIX}${String(roomId).toUpperCase()}`,
    JSON.stringify({ token, participantId })
  );
}

export function loadGuestSession(roomId) {
  if (!roomId) return null;
  try {
    const raw = sessionStorage.getItem(`${SESSION_KEY_PREFIX}${String(roomId).toUpperCase()}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function apiRequest(path, { method = 'GET', body = null, token = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BACKEND_URL}/api${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function apiCreateRoom({ displayName, roomName, settings }) {
  const data = await apiRequest('/rooms', {
    method: 'POST',
    body: { displayName, roomName, settings },
  });
  saveGuestSession(data.roomId, { token: data.token, participantId: data.participantId });
  return data;
}

export async function apiJoinRoom({ roomId, displayName }) {
  const data = await apiRequest(`/rooms/${encodeURIComponent(roomId)}/join`, {
    method: 'POST',
    body: { displayName },
  });
  saveGuestSession(data.roomId, { token: data.token, participantId: data.participantId });
  return data;
}

export async function apiGetRoomState(roomId) {
  const data = await apiRequest(`/rooms/${encodeURIComponent(roomId)}`);
  return data.room;
}

export async function apiSelectTeam(roomId, teamId) {
  const sess = loadGuestSession(roomId);
  if (!sess?.token) throw new Error('Guest session expired. Please rejoin the room.');
  const data = await apiRequest(`/rooms/${encodeURIComponent(roomId)}/select-team`, {
    method: 'POST',
    body: { teamId },
    token: sess.token,
  });
  return data.room;
}

export async function apiSetReady(roomId, ready) {
  const sess = loadGuestSession(roomId);
  if (!sess?.token) throw new Error('Guest session expired. Please rejoin the room.');
  const data = await apiRequest(`/rooms/${encodeURIComponent(roomId)}/ready`, {
    method: 'POST',
    body: { ready },
    token: sess.token,
  });
  return data.room;
}

export function connectRoomSocket(roomId, handlers = {}) {
  const sess = loadGuestSession(roomId);
  if (!sess?.token) throw new Error('Guest session expired. Please rejoin the room.');
  if (typeof window.io !== 'function') {
    throw new Error('Socket.IO client script is not loaded.');
  }

  const socket = window.io(BACKEND_URL, { transports: ['websocket', 'polling'] });
  const cleanId = String(roomId).toUpperCase();

  socket.on('connect', () => {
    socket.emit('room:join', { roomId: cleanId, token: sess.token }, (ack) => {
      if (!ack?.ok) handlers.onError?.(new Error(ack?.error || 'Failed to join room socket.'));
    });
  });

  socket.on('room:state', (room) => handlers.onRoomState?.(room));
  socket.on('room:participantsUpdated', (participants) => handlers.onParticipantsUpdated?.(participants));
  socket.on('room:teamsUpdated', (teams) => handlers.onTeamsUpdated?.(teams));
  socket.on('auction:state', (state) => handlers.onAuctionState?.(state));
  socket.on('auction:playerLive', (payload) => handlers.onPlayerLive?.(payload));
  socket.on('auction:bidAccepted', (auction) => handlers.onBidAccepted?.(auction));
  socket.on('auction:bidRejected', (err) => handlers.onBidRejected?.(err));
  socket.on('auction:playerResult', (res) => handlers.onPlayerResult?.(res));
  socket.on('auction:completed', (res) => handlers.onCompleted?.(res));

  return {
    socket,
    startAuction: () =>
      new Promise((resolve, reject) => {
        socket.emit('auction:start', { roomId: cleanId, token: sess.token }, (ack) => {
          if (ack?.ok) resolve(ack.state);
          else reject(new Error(ack?.error || 'Failed to start auction.'));
        });
      }),
    placeBid: () =>
      new Promise((resolve, reject) => {
        socket.emit('auction:placeBid', { roomId: cleanId, token: sess.token }, (ack) => {
          if (ack?.ok) resolve(ack.currentAuction);
          else reject(new Error(ack?.error || 'Bid rejected.'));
        });
      }),
    disconnect: () => socket.disconnect(),
  };
}
