import { configured } from '../firebase-init.js';
import { getParticipantId, getDisplayName, getRoomIdFromUrl } from '../session.js';
import {
  subscribeConnection,
  subscribeRoom,
  attachPresence,
  selectTeam,
} from '../room-service.js';
import { renderTopbar, updateNetworkPill, renderConfigBanner } from '../components.js';
import { escapeHtml, formatINR, showToast, friendlyError } from '../utils.js';
import { setOfflineBanner } from '../network.js';

const roomId = getRoomIdFromUrl();
const participantId = getParticipantId();
const displayName = getDisplayName();

const loadingEl = document.getElementById('teams-loading');
const appEl = document.getElementById('teams-app');
const errorEl = document.getElementById('ts-error');
const gridEl = document.getElementById('team-select-grid');
const continueBtn = document.getElementById('ts-continue-btn');

let selecting = false;

if (!configured) {
  renderConfigBanner();
  loadingEl.innerHTML = `<h3>Connection not set up</h3><p class="card-subtitle">Please check your database configuration.</p>`;
} else if (!roomId) {
  window.location.href = './index.html';
}

renderTopbar('teams', { roomId, displayName });
subscribeConnection((online) => updateNetworkPill(online, configured));

if (configured && roomId) {
  attachPresence(roomId, participantId);
  subscribeRoom(roomId, (room) => {
    if (!room) {
      loadingEl.classList.remove('hidden');
      appEl.classList.add('hidden');
      loadingEl.innerHTML = `<h3>Room not found</h3><p class="card-subtitle" style="margin-bottom:14px;">This Room ID does not exist or has expired.</p><a href="./index.html" class="btn btn-gold">Back to Home</a>`;
      return;
    }

    if (room.meta?.status === 'LIVE') {
      window.location.href = `./arena.html?room=${encodeURIComponent(roomId)}`;
      return;
    }
    if (room.meta?.status === 'COMPLETED') {
      window.location.href = `./results.html?room=${encodeURIComponent(roomId)}`;
      return;
    }
    if (room.meta?.status === 'CLOSED') {
      loadingEl.classList.remove('hidden');
      appEl.classList.add('hidden');
      loadingEl.innerHTML = `<h3>Room closed</h3><p class="card-subtitle" style="margin-bottom:14px;">This room was closed by the host.</p><a href="./index.html" class="btn btn-gold">Back to Home</a>`;
      return;
    }

    loadingEl.classList.add('hidden');
    appEl.classList.remove('hidden');
    renderTeamSelection(room);
  });
}

function renderTeamSelection(room) {
  document.getElementById('ts-room-id').textContent = room.meta?.roomId || roomId;
  const teams = Object.values(room.teams || {});
  const me = room.participants?.[participantId];
  const myTeam = me?.teamId ? room.teams?.[me.teamId] : null;

  gridEl.innerHTML = teams
    .map((t) => {
      const takenByOther = t.ownerId && t.ownerId !== participantId;
      const isMine = t.ownerId === participantId;
      return `
        <button
          type="button"
          class="team-pick-card ${isMine ? 'mine' : ''} ${takenByOther ? 'taken' : ''}"
          style="--team-color:${escapeHtml(t.color || '#f5b942')}"
          data-team="${escapeHtml(t.teamId)}"
          ${takenByOther || selecting ? 'disabled' : ''}
        >
          <img src="${escapeHtml(t.logoUrl)}" alt="${escapeHtml(t.shortName)}" loading="lazy" onerror="this.src='./assets/placeholders/team-placeholder.svg'" />
          <strong style="font-size:1.15rem;font-family:var(--font-display);">${escapeHtml(t.name)}</strong>
          <span class="card-subtitle">Purse: ${formatINR(t.initialPurse)}</span>
          ${
            isMine
              ? '<span class="badge badge-gold">Selected by You</span>'
              : takenByOther
                ? `<span class="badge badge-unsold">Already Selected (${escapeHtml(t.ownerName)})</span>`
                : '<span class="badge badge-sold">Available</span>'
          }
        </button>
      `;
    })
    .join('');

  gridEl.querySelectorAll('button[data-team]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      errorEl.classList.add('hidden');
      if (!me) {
        errorEl.textContent = 'Please join this room from the Home page first.';
        errorEl.classList.remove('hidden');
        return;
      }
      if (selecting) return;
      selecting = true;
      btn.disabled = true;
      try {
        await selectTeam(roomId, participantId, me.displayName || displayName || 'Player', btn.dataset.team);
        showToast(`You picked ${btn.dataset.team.toUpperCase()}!`, 'success');
      } catch (err) {
        errorEl.textContent = friendlyError(err);
        errorEl.classList.remove('hidden');
      } finally {
        selecting = false;
      }
    });
  });

  if (myTeam) {
    document.getElementById('ts-selected-label').textContent = `Selected: ${myTeam.name} (${myTeam.shortName})`;
    document.getElementById('ts-selected-hint').textContent = 'You can switch teams anytime before the auction starts.';
    continueBtn.href = `./lobby.html?room=${encodeURIComponent(roomId)}`;
    continueBtn.style.pointerEvents = 'auto';
    continueBtn.style.opacity = '1';
  } else {
    document.getElementById('ts-selected-label').textContent = 'No team selected yet';
    document.getElementById('ts-selected-hint').textContent = 'Tap any available IPL team above to continue.';
    continueBtn.style.pointerEvents = 'none';
    continueBtn.style.opacity = '0.45';
  }
}

document.getElementById('ts-copy-btn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(roomId);
    showToast(`Room ID ${roomId} copied!`, 'success');
  } catch {
    showToast(`Room ID: ${roomId}`, 'info');
  }
});

document.getElementById('ts-leave-btn').addEventListener('click', () => {
  if (confirm('Leave this room and return to the Home page?')) {
    window.location.href = './index.html';
  }
});
