/**
 * Lightweight browser-tab participant session identity (NO auth / NO passwords).
 *
 * Uses `sessionStorage` so each browser tab can act as a separate friend when
 * testing multiplayer rooms on the same machine, while 100% of room, team,
 * purse, bid, and auction state lives in Firebase Realtime Database.
 */

const KEY_PID = 'iplArena_participantId';
const KEY_NAME = 'iplArena_displayName';

export function getParticipantId() {
  let pid = sessionStorage.getItem(KEY_PID);
  if (!pid) {
    const rand = Math.random().toString(36).slice(2, 10);
    pid = `p_${Date.now().toString(36)}_${rand}`;
    sessionStorage.setItem(KEY_PID, pid);
  }
  return pid;
}

export function getDisplayName() {
  return sessionStorage.getItem(KEY_NAME) || '';
}

export function setDisplayName(name) {
  const clean = String(name || '').trim().slice(0, 32);
  sessionStorage.setItem(KEY_NAME, clean);
  return clean;
}

export function getRoomIdFromUrl() {
  const raw = new URLSearchParams(window.location.search).get('room') || '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}
