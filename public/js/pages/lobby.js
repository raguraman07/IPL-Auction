import { configured } from '../firebase-init.js';
import { getParticipantId, getDisplayName, getRoomIdFromUrl } from '../session.js';
import {
  subscribeConnection,
  subscribeServerTimeOffset,
  subscribeRoom,
  attachPresence,
  toggleReady,
  kickParticipant,
  startAuction,
  closeRoom,
} from '../room-service.js';
import { renderTopbar, updateNetworkPill, renderConfigBanner, teamChipHtml } from '../components.js';
import { escapeHtml, showToast, friendlyError } from '../utils.js';
import { setOfflineBanner } from '../network.js';

const roomId = getRoomIdFromUrl();
const participantId = getParticipantId();
const displayName = getDisplayName();

const loadingEl = document.getElementById('lobby-loading');
const appEl = document.getElementById('lobby-app');

let currentRoom = null;
let isOwner = false;
let serverOffset = 0;

if (!configured) {
  renderConfigBanner();
  loadingEl.innerHTML = `<h3>Connection not set up</h3><p class="card-subtitle">Please check your database configuration.</p>`;
} else if (!roomId) {
  window.location.href = './index.html';
}

renderTopbar('lobby', { roomId, displayName });
document.getElementById('change-team-link').href = `./teams.html?room=${encodeURIComponent(roomId)}`;
subscribeConnection((online) => updateNetworkPill(online, configured));
subscribeServerTimeOffset((offset) => { serverOffset = offset; });

if (configured && roomId) {
  attachPresence(roomId, participantId);
  subscribeRoom(roomId, (room) => {
    if (!room) {
      loadingEl.classList.remove('hidden');
      appEl.classList.add('hidden');
      loadingEl.innerHTML = `<h3>Room not found</h3><p class="card-subtitle" style="margin-bottom:14px;">This room does not exist or has expired.</p><a href="./index.html" class="btn btn-gold">Back to Home</a>`;
      return;
    }

    currentRoom = room;
    const status = room.meta?.status;
    if (status === 'LIVE') {
      window.location.href = `./arena.html?room=${encodeURIComponent(roomId)}`;
      return;
    }
    if (status === 'COMPLETED') {
      window.location.href = `./results.html?room=${encodeURIComponent(roomId)}`;
      return;
    }
    if (status === 'CLOSED') {
      loadingEl.classList.remove('hidden');
      appEl.classList.add('hidden');
      loadingEl.innerHTML = `<h3>Room closed</h3><p class="card-subtitle" style="margin-bottom:14px;">This room was closed by the host.</p><a href="./index.html" class="btn btn-gold">Back to Home</a>`;
      return;
    }

    loadingEl.classList.add('hidden');
    appEl.classList.remove('hidden');
    renderLobby(room);
  });
}

function renderLobby(room) {
  const meta = room.meta || {};
  const settings = room.settings || {};
  const participants = room.participants || {};
  const partList = Object.values(participants);
  const teams = room.teams || {};
  const me = participants[participantId];

  isOwner = meta.ownerId === participantId;

  const requiredCount = Number(meta.teamCount || settings.teamCount || Object.keys(teams).length || 6);
  const readyCount = partList.filter((p) => p.ready && p.teamId).length;
  document.getElementById('lobby-room-name').textContent = meta.roomName || 'Auction Room';
  document.getElementById('lobby-room-id').textContent = meta.roomId || roomId;
  document.getElementById('lobby-owner-name').textContent = meta.ownerName || '—';
  document.getElementById('lobby-count-badge').textContent = `${partList.length} / ${requiredCount} Joined`;
  document.getElementById('lobby-ready-count').textContent = `${readyCount} of ${requiredCount}`;
  document.getElementById('lobby-ready-bar').style.width = `${(readyCount / Math.max(1, requiredCount)) * 100}%`;

  // Participants list
  const pList = document.getElementById('participant-list');
  pList.innerHTML = partList
    .sort((a, b) => Number(a.joinedAt || 0) - Number(b.joinedAt || 0))
    .map((p) => {
      const team = p.teamId ? teams[p.teamId] : null;
      const isPOwner = p.participantId === meta.ownerId;
      return `
        <div class="participant-row">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <span class="presence-dot ${p.online ? 'online' : ''}" title="${p.online ? 'Online' : 'Offline'}"></span>
            <div style="min-width:0;">
              <div style="font-weight:600;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span>${escapeHtml(p.displayName)}</span>
                ${isPOwner ? '<span class="badge badge-gold">Host</span>' : ''}
              </div>
              <div style="margin-top:3px;">${team ? teamChipHtml(team) : '<span class="card-subtitle">Picking a team...</span>'}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="badge ${p.ready ? 'badge-sold' : 'badge-unsold'}">${p.ready ? 'Ready' : 'Not Ready'}</span>
            ${
              isOwner && p.participantId !== participantId
                ? `<button class="btn btn-sm btn-danger" data-kick="${escapeHtml(p.participantId)}" title="Remove player">Remove</button>`
                : ''
            }
          </div>
        </div>
      `;
    })
    .join('');

  pList.querySelectorAll('button[data-kick]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Remove this player from the room?')) return;
      try {
        await kickParticipant(roomId, btn.dataset.kick);
        showToast('Player removed.', 'info');
      } catch (err) {
        showToast(friendlyError(err), 'error');
      }
    });
  });

  // Ready button
  const readyBtn = document.getElementById('toggle-ready-btn');
  const amReady = Boolean(me?.ready);
  if (!me?.teamId) {
    readyBtn.textContent = 'Select a Team First';
    readyBtn.disabled = true;
    readyBtn.className = 'btn btn-lg';
  } else {
    readyBtn.disabled = false;
    readyBtn.textContent = amReady ? 'Ready ✓ (Tap to Cancel)' : "I'm Ready";
    readyBtn.className = `btn btn-lg ${amReady ? 'btn-gold' : 'btn-success'}`;
  }

  // What happens next message + Start button (MIN 2, MAX 10)
  const MIN_PARTICIPANTS = 2;
  const MAX_PARTICIPANTS = 10;
  const notice = document.getElementById('lobby-next-notice');
  const hasMin = partList.length >= MIN_PARTICIPANTS && partList.length <= MAX_PARTICIPANTS;
  const allHaveTeams = partList.every((p) => Boolean(p.teamId));
  const allReady = hasMin && allHaveTeams && readyCount === partList.length;

  if (!me?.teamId) {
    notice.textContent = 'Tap "Change Team" to choose your IPL franchise before clicking Ready.';
  } else if (partList.length < MIN_PARTICIPANTS) {
    notice.textContent = `${partList.length}/${MAX_PARTICIPANTS} joined – Need 1 more participant.`;
  } else if (!allHaveTeams) {
    notice.textContent = `${partList.length}/${MAX_PARTICIPANTS} joined – Minimum players reached. Waiting for all joined participants to pick a team.`;
  } else if (!allReady) {
    notice.textContent = `${partList.length}/${MAX_PARTICIPANTS} joined – Minimum players reached. Waiting for all joined participants to be ready.`;
  } else {
    notice.textContent = isOwner
      ? `${partList.length}/${MAX_PARTICIPANTS} joined – Everyone is ready! Click "Start Auction" to launch.`
      : `${partList.length}/${MAX_PARTICIPANTS} joined – Everyone is ready! Waiting for the host to start the auction.`;
  }

  document.getElementById('owner-controls').classList.toggle('hidden', !isOwner);
  const saveSettingsBtn = document.getElementById('save-settings-btn');
  if (saveSettingsBtn) saveSettingsBtn.classList.add('hidden');

  const startBtn = document.getElementById('start-auction-btn');
  startBtn.disabled = !allReady;
  if (partList.length < MIN_PARTICIPANTS) {
    startBtn.textContent = 'Waiting for 1 More Participant';
  } else if (!allHaveTeams || !allReady) {
    startBtn.textContent = 'Waiting for Participants to Be Ready';
  } else {
    startBtn.textContent = `Start Auction (${readyCount}/${MAX_PARTICIPANTS} Ready)`;
  }

  // Settings fields (read-only summary in lobby — locked after creation)
  const fields = {
    'ls-purse': settings.startingPurse ?? settings.initialPurse ?? 1000000000,
    'ls-inc': settings.bidIncrement ?? 2500000,
    'ls-timer': settings.auctionDuration ?? settings.timerSeconds ?? 20,
    'ls-min': settings.minimumSquad ?? settings.minSquadSize ?? 15,
    'ls-max': settings.maximumSquad ?? settings.maxSquadSize ?? 25,
    'ls-os': settings.overseasLimit ?? settings.maxOverseas ?? 8,
  };
  Object.entries(fields).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) { el.value = val; el.disabled = true; }
  });
}

document.getElementById('copy-id-btn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(roomId);
    showToast(`Room ID ${roomId} copied!`, 'success');
  } catch {
    showToast(`Room ID: ${roomId}`, 'info');
  }
});

document.getElementById('share-btn').addEventListener('click', async () => {
  const shareUrl = `${window.location.origin}${window.location.pathname.replace('lobby.html', 'index.html')}?join=${roomId}`;
  const shareText = `Join my IPL Auction Arena room! Room ID: ${roomId}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'IPL Auction Arena', text: shareText, url: shareUrl }); return; } catch {}
  }
  try {
    await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
    showToast('Invite link copied!', 'success');
  } catch {
    showToast(shareText, 'info');
  }
});

document.getElementById('toggle-ready-btn').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const amReady = Boolean(currentRoom?.participants?.[participantId]?.ready);
  btn.disabled = true;
  try {
    await toggleReady(roomId, participantId, !amReady);
  } catch (err) {
    console.error('[StartAuction]', err);
    showToast(friendlyError(err), 'error');
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('lobby-settings-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
});

document.getElementById('start-auction-btn').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  btn.textContent = 'Starting auction...';
  try {
    await startAuction(roomId, serverOffset);
    window.location.href = `./arena.html?room=${encodeURIComponent(roomId)}`;
  } catch (err) {
    console.error('[StartAuction]', err);
    showToast(friendlyError(err), 'error');
    btn.disabled = false;
    btn.textContent = 'Start Auction';
  }
});

document.getElementById('close-room-btn').addEventListener('click', async () => {
  if (!confirm('Close this room for everyone?')) return;
  try {
    await closeRoom(roomId);
    window.location.href = './index.html';
  } catch (err) {
    console.error('[StartAuction]', err);
    showToast(friendlyError(err), 'error');
  }
});

document.getElementById('leave-room-btn').addEventListener('click', () => {
  if (confirm('Leave this auction room and go back home?')) {
    window.location.href = './index.html';
  }
});
