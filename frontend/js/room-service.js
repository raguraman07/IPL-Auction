/**
 * Room & Auction Service — MongoDB Atlas + Express + Socket.IO
 * Zero Firebase dependencies.
 */
import {
  apiCreateRoom,
  apiJoinRoom,
  apiGetRoomState,
  apiSelectTeam,
  apiSetReady,
  connectRoomSocket,
  BACKEND_URL,
} from './api-client.js';

export const configured = Boolean(BACKEND_URL);

export const DEFAULT_CATEGORY_ORDER = [
  'Batters',
  'Wicketkeepers',
  'Batting All-rounders',
  'Bowling All-rounders',
  'Fast Bowlers',
  'Spin Bowlers',
  'Emerging IPL Players',
];

export const DEFAULT_ROOM_SETTINGS = {
  teamCount: 10,
  startingPurse: 1000000000,
  minimumSquad: 11,
  maximumSquad: 11,
  overseasLimit: 4,
  bidIncrement: 2500000,
  auctionDuration: 12,
  categoryOrder: [...DEFAULT_CATEGORY_ORDER],
  reAuctionUnsold: true,
};

let activeSocketClient = null;
let cachedRoom = null;

export function getNextBidAmount(currentAuction, settings) {
  const inc = Number(currentAuction?.bidIncrement || settings?.bidIncrement || DEFAULT_ROOM_SETTINGS.bidIncrement);
  if (!currentAuction || !currentAuction.hasBids) {
    return Number(currentAuction?.basePrice || 0);
  }
  return Number(currentAuction.currentBid || 0) + inc;
}

export async function createRoom({ displayName, roomName, settings }) {
  return apiCreateRoom({ displayName, roomName, settings });
}

export async function joinRoom({ roomId, displayName }) {
  return apiJoinRoom({ roomId, displayName });
}

export async function selectTeam(roomId, _participantId, teamId) {
  return apiSelectTeam(roomId, teamId);
}

export async function toggleReady(roomId, _participantId, ready) {
  return apiSetReady(roomId, ready);
}

export async function startAuction(roomId) {
  if (!activeSocketClient) throw new Error('Not connected to room socket.');
  return activeSocketClient.startAuction();
}

export async function placeBid({ roomId }) {
  if (!activeSocketClient) throw new Error('Not connected to room socket.');
  return activeSocketClient.placeBid();
}

export function subscribeRoom(roomId, onUpdate) {
  apiGetRoomState(roomId)
    .then((room) => {
      cachedRoom = room;
      onUpdate(room);
    })
    .catch(() => onUpdate(null));

  try {
    activeSocketClient = connectRoomSocket(roomId, {
      onRoomState: (room) => {
        cachedRoom = room;
        onUpdate(room);
      },
      onParticipantsUpdated: (participants) => {
        if (cachedRoom) {
          cachedRoom = { ...cachedRoom, participants };
          onUpdate(cachedRoom);
        }
      },
      onTeamsUpdated: (teams) => {
        if (cachedRoom) {
          cachedRoom = { ...cachedRoom, teams };
          onUpdate(cachedRoom);
        }
      },
      onAuctionState: (state) => {
        cachedRoom = { ...(cachedRoom || {}), ...state };
        onUpdate(cachedRoom);
      },
      onPlayerLive: ({ currentAuction, auctionQueue }) => {
        if (cachedRoom) {
          cachedRoom = { ...cachedRoom, currentAuction, auctionQueue };
          onUpdate(cachedRoom);
        }
      },
      onBidAccepted: (currentAuction) => {
        if (cachedRoom) {
          cachedRoom = { ...cachedRoom, currentAuction };
          onUpdate(cachedRoom);
        }
      },
      onPlayerResult: (res) => {
        if (cachedRoom && cachedRoom.currentAuction) {
          cachedRoom = {
            ...cachedRoom,
            currentAuction: {
              ...cachedRoom.currentAuction,
              status: 'RESULT',
              countdownDeadline: null,
              nextPlayerAt: res.nextPlayerAt,
              lastResult: res,
            },
          };
          onUpdate(cachedRoom);
        }
      },
      onCompleted: () => {
        if (cachedRoom) {
          cachedRoom = {
            ...cachedRoom,
            meta: { ...(cachedRoom.meta || {}), status: 'COMPLETED' },
          };
          onUpdate(cachedRoom);
        }
      },
    });
  } catch (err) {
    console.warn('[Socket]', err.message);
  }

  return () => {
    activeSocketClient?.disconnect();
    activeSocketClient = null;
  };
}

export function subscribeConnection(callback) {
  callback(navigator.onLine);
  const onOnline = () => callback(true);
  const onOffline = () => callback(false);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
  };
}

export function subscribeServerTimeOffset(callback) {
  callback(0);
  return () => {};
}

export function attachPresence() {}
export async function closeRoom() {}
export async function finishAuction() {}
export async function sendChatMessage() {}
export async function kickParticipant() {}
export async function autoPickNextRandomPlayer() { return false; }
export async function autoFinalizeCurrentPlayer() { return false; }
export async function tryClaimCoordinatorLease() {}
export async function cleanupExpiredCompletedRooms() { return 0; }
