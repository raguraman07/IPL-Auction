import { configured } from '../firebase-init.js';
import { getParticipantId, getDisplayName, setDisplayName } from '../session.js';
import { DEFAULT_CATEGORY_ORDER, createRoom, joinRoom, subscribeConnection } from '../room-service.js';
import { LOCAL_TEAM_LOGOS } from '../assets.js';
import { updateNetworkPill, renderConfigBanner } from '../components.js';
import { escapeHtml, showToast, friendlyError } from '../utils.js';
import { setOfflineBanner } from '../network.js';

if (!configured) renderConfigBanner();
subscribeConnection((online) => {
  updateNetworkPill(online, configured);
  if (configured) setOfflineBanner(online);
});

// Scroll-triggered section reveals (respects prefers-reduced-motion)
const revealEls = document.querySelectorAll('.reveal-on-scroll');
if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealEls.forEach((el) => io.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add('is-visible'));
}

const savedName = getDisplayName();
if (savedName) {
  document.getElementById('cr-name').value = savedName;
  document.getElementById('jr-name').value = savedName;
}

const joinParam = new URLSearchParams(window.location.search).get('join');
if (joinParam) {
  document.getElementById('jr-room').value = joinParam.toUpperCase().slice(0, 6);
  document.getElementById('join-modal').classList.remove('hidden');
}

const openModal = (id) => document.getElementById(id)?.classList.remove('hidden');
const closeModal = (id) => document.getElementById(id)?.classList.add('hidden');

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});
document.querySelectorAll('.modal-backdrop').forEach((b) => {
  b.addEventListener('click', (e) => { if (e.target === b) b.classList.add('hidden'); });
});

// Creator dynamic state
let targetTeamCount = 6;
let selectedTeams = [];
let categoryOrder = [...DEFAULT_CATEGORY_ORDER];
let createdRoomId = '';

const countSelect = document.getElementById('cr-team-count');
const teamGrid = document.getElementById('creator-team-grid');
const selectedBadge = document.getElementById('cr-selected-badge');
const submitBtn = document.getElementById('cr-submit');

function renderCreatorTeams() {
  selectedBadge.textContent = `${selectedTeams.length} / ${targetTeamCount} Selected`;
  const exactMatch = selectedTeams.length === targetTeamCount;
  submitBtn.disabled = !exactMatch;
  submitBtn.textContent = exactMatch
    ? `Create Room (${targetTeamCount} Teams)`
    : `Select ${targetTeamCount - selectedTeams.length} More Team${targetTeamCount - selectedTeams.length === 1 ? '' : 's'}`;

  const full = selectedTeams.length >= targetTeamCount;

  teamGrid.innerHTML = LOCAL_TEAM_LOGOS.map((t) => {
    const isSelected = selectedTeams.includes(t.id);
    return `
      <button
        type="button"
        class="creator-team-card ${isSelected ? 'selected' : ''}"
        data-tid="${escapeHtml(t.id)}"
        ${!isSelected && full ? 'disabled' : ''}
      >
        <img src="${escapeHtml(t.path)}" alt="${escapeHtml(t.shortName)}" onerror="this.src='./assets/placeholders/team-placeholder.svg'" />
        <strong style="font-size:0.86rem;">${escapeHtml(t.shortName)}</strong>
        <span class="badge ${isSelected ? 'badge-gold' : 'badge-unsold'}" style="font-size:0.62rem;">${isSelected ? 'Selected' : 'Pick'}</span>
      </button>
    `;
  }).join('');

  teamGrid.querySelectorAll('button[data-tid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.tid;
      if (selectedTeams.includes(id)) {
        selectedTeams = selectedTeams.filter((x) => x !== id);
      } else if (selectedTeams.length < targetTeamCount) {
        selectedTeams.push(id);
      }
      renderCreatorTeams();
    });
  });
}

function renderCategoryOrder() {
  const listEl = document.getElementById('cat-order-list');
  listEl.innerHTML = categoryOrder
    .map(
      (cat, idx) => `
      <div class="cat-order-row">
        <span><strong>${idx + 1}.</strong> ${escapeHtml(cat)}</span>
        <span style="display:flex;gap:4px;">
          <button type="button" class="btn btn-sm btn-ghost" data-move="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>▲</button>
          <button type="button" class="btn btn-sm btn-ghost" data-move="down" data-idx="${idx}" ${idx === categoryOrder.length - 1 ? 'disabled' : ''}>▼</button>
        </span>
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll('button[data-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.idx);
      const dir = btn.dataset.move === 'up' ? -1 : 1;
      const j = i + dir;
      if (j < 0 || j >= categoryOrder.length) return;
      [categoryOrder[i], categoryOrder[j]] = [categoryOrder[j], categoryOrder[i]];
      renderCategoryOrder();
    });
  });
}

countSelect.addEventListener('change', () => {
  targetTeamCount = Number(countSelect.value);
  if (selectedTeams.length > targetTeamCount) {
    selectedTeams = selectedTeams.slice(0, targetTeamCount);
  }
  renderCreatorTeams();
});

const openCreateModal = () => {
  document.getElementById('cr-error').classList.add('hidden');
  document.getElementById('create-room-form').classList.remove('hidden');
  document.getElementById('create-success').classList.add('hidden');
  targetTeamCount = Number(countSelect.value);
  renderCreatorTeams();
  renderCategoryOrder();
  openModal('create-modal');
};

document.getElementById('open-create-btn').addEventListener('click', openCreateModal);
document.getElementById('final-cta-btn')?.addEventListener('click', openCreateModal);

document.getElementById('open-join-btn').addEventListener('click', () => {
  document.getElementById('jr-error').classList.add('hidden');
  openModal('join-modal');
});

document.getElementById('create-room-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('cr-error');
  errBox.classList.add('hidden');

  const displayName = setDisplayName(document.getElementById('cr-name').value);
  const roomName = document.getElementById('cr-room').value.trim();

  if (selectedTeams.length !== targetTeamCount) {
    errBox.textContent = `Please select exactly ${targetTeamCount} IPL teams.`;
    errBox.classList.remove('hidden');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Creating room...';
  try {
    const participantId = getParticipantId();
    const { roomId } = await createRoom({
      participantId,
      displayName,
      roomName,
      selectedTeamIds: selectedTeams,
      settings: {
        teamCount: targetTeamCount,
        startingPurse: Number(document.getElementById('cr-purse').value),
        bidIncrement: Number(document.getElementById('cr-inc').value),
        auctionDuration: Number(document.getElementById('cr-timer').value),
        minimumSquad: Number(document.getElementById('cr-min').value),
        maximumSquad: Number(document.getElementById('cr-max').value),
        overseasLimit: Number(document.getElementById('cr-os').value),
        reAuctionUnsold: document.getElementById('cr-reauction').checked,
        categoryOrder: [...categoryOrder],
      },
    });
    createdRoomId = roomId;
    document.getElementById('created-room-id').textContent = roomId;
    document.getElementById('created-continue-btn').href = `./teams.html?room=${encodeURIComponent(roomId)}`;
    document.getElementById('create-room-form').classList.add('hidden');
    document.getElementById('create-success').classList.remove('hidden');
    showToast(`Room ${roomId} created!`, 'success');
  } catch (err) {
    errBox.textContent = friendlyError(err);
    errBox.classList.remove('hidden');
  } finally {
    renderCreatorTeams();
  }
});

document.getElementById('created-copy-btn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(createdRoomId); showToast(`Copied ${createdRoomId}!`, 'success'); }
  catch { showToast(`Room ID: ${createdRoomId}`, 'info'); }
});

document.getElementById('created-share-btn').addEventListener('click', async () => {
  const url = `${window.location.origin}${window.location.pathname}?join=${createdRoomId}`;
  const text = `Join my IPL Auction Arena room! Room ID: ${createdRoomId}`;
  if (navigator.share) { try { await navigator.share({ title: 'IPL Auction Arena', text, url }); return; } catch {} }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); showToast('Invite link copied!', 'success'); }
  catch { showToast(text, 'info'); }
});

document.getElementById('join-room-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('jr-error');
  const btn = document.getElementById('jr-submit');
  errBox.classList.add('hidden');

  const displayName = setDisplayName(document.getElementById('jr-name').value);
  const roomId = document.getElementById('jr-room').value.trim().toUpperCase();

  btn.disabled = true;
  btn.textContent = 'Joining...';
  try {
    const participantId = getParticipantId();
    const { roomId: validId, redirect } = await joinRoom({ participantId, displayName, roomId });
    showToast(`Joined room ${validId}!`, 'success');
    window.location.href = `./${redirect}.html?room=${encodeURIComponent(validId)}`;
  } catch (err) {
    errBox.textContent = friendlyError(err);
    errBox.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Join Room';
  }
});

// Mobile hamburger navigation toggle
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileNavDrawer = document.getElementById('mobile-nav-drawer');
if (mobileMenuBtn && mobileNavDrawer) {
  mobileMenuBtn.addEventListener('click', () => {
    const isOpen = mobileNavDrawer.classList.toggle('open');
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
  });
  mobileNavDrawer.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      mobileNavDrawer.classList.remove('open');
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    });
  });
}
