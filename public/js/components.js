import { escapeHtml, formatINR, getPlayerPhoto, isOverseas } from './utils.js';

/**
 * Shared top navigation bar for IPL Auction Arena (No Auth / Multiplayer Rooms).
 */
export function renderTopbar(activePage, { roomId = '', displayName = '', badgeText = '' } = {}) {
  const header = document.getElementById('app-topbar');
  if (!header) return;

  const qs = roomId ? `?room=${encodeURIComponent(roomId)}` : '';
  header.className = 'topbar';
  header.innerHTML = `
    <div class="container topbar-inner">
      <a href="./index.html" class="brand">
        <img src="./assets/favicon.svg" alt="IPL Auction Arena Logo" />
        <span>IPL <span class="brand-accent">AUCTION ARENA</span></span>
      </a>
      <nav class="nav-links" aria-label="Primary">
        <a href="./index.html" class="nav-link ${activePage === 'home' ? 'active' : ''}">Home</a>
        ${roomId ? `<a href="./teams.html${qs}" class="nav-link ${activePage === 'teams' ? 'active' : ''}">Teams</a>` : ''}
        ${roomId ? `<a href="./lobby.html${qs}" class="nav-link ${activePage === 'lobby' ? 'active' : ''}">Lobby</a>` : ''}
        ${roomId ? `<a href="./arena.html${qs}" class="nav-link ${activePage === 'arena' ? 'active' : ''}">Arena</a>` : ''}
        ${roomId ? `<a href="./results.html${qs}" class="nav-link ${activePage === 'results' ? 'active' : ''}">Results</a>` : ''}
      </nav>
      <div class="topbar-right">
        ${roomId ? `<span class="badge badge-gold mono">ROOM ${escapeHtml(roomId)}</span>` : ''}
        ${badgeText ? `<span class="badge badge-purple">${escapeHtml(badgeText)}</span>` : ''}
        ${displayName ? `<span class="card-subtitle" style="font-weight:600;">${escapeHtml(displayName)}</span>` : ''}
        <div id="network-pill" class="net-pill" title="Realtime Database connection status">
          <span class="net-dot"></span>
          <span id="network-label">Connecting</span>
        </div>
      </div>
    </div>
  `;
}

export function updateNetworkPill(online, configured = true) {
  const pill = document.getElementById('network-pill');
  const label = document.getElementById('network-label');
  if (!pill || !label) return;
  if (!configured) {
    pill.className = 'net-pill offline';
    label.textContent = 'Not Configured';
    return;
  }
  pill.className = `net-pill ${online ? 'online' : 'offline'}`;
  label.textContent = online ? 'Live Sync' : 'Offline';
}

export function renderConfigBanner(containerId = 'config-banner-slot') {
  const slot = document.getElementById(containerId);
  if (!slot) return;
  slot.innerHTML = `
    <div class="config-banner container">
      <div>
        <strong>Firebase Realtime Database Setup Required:</strong>
        Paste your Firebase Web App config into <code>public/js/firebase-config.js</code> and deploy <code>database.rules.json</code>.
        Works 100% on the free Spark plan — no login, Storage, or Cloud Functions required.
      </div>
      <span class="badge badge-gold">See README.md</span>
    </div>
  `;
}

export function statusBadgeHtml(status) {
  const s = String(status || 'AVAILABLE').toUpperCase();
  if (s === 'LIVE') return `<span class="badge badge-live"><span class="dot"></span>LIVE</span>`;
  if (s === 'PAUSED') return `<span class="badge badge-paused">PAUSED</span>`;
  if (s === 'SOLD') return `<span class="badge badge-sold">SOLD</span>`;
  if (s === 'UNSOLD') return `<span class="badge badge-unsold">UNSOLD</span>`;
  if (s === 'WAITING') return `<span class="badge badge-purple">WAITING</span>`;
  if (s === 'COMPLETED') return `<span class="badge badge-gold">COMPLETED</span>`;
  if (s === 'CLOSED') return `<span class="badge badge-unsold">CLOSED</span>`;
  return `<span class="badge badge-available">AVAILABLE</span>`;
}

export function teamChipHtml(team) {
  if (!team || (!team.shortName && !team.teamShortName && !team.name && !team.teamName)) {
    return '<span class="card-subtitle">—</span>';
  }
  const color = team.color || team.teamColor || '#f7c948';
  const label = team.shortName || team.teamShortName || team.name || team.teamName || 'TEAM';
  return `
    <span class="team-chip">
      <span class="team-swatch" style="background:${escapeHtml(color)}"></span>
      ${escapeHtml(label)}
    </span>
  `;
}

export function renderCountdownRing(containerEl, remainingSec, totalSec) {
  if (!containerEl) return;
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = Math.max(1, Number(totalSec || 20));
  const clamped = Math.max(0, Math.min(safeTotal, Number(remainingSec || 0)));
  const offset = circumference * (1 - clamped / safeTotal);
  const urgent = clamped <= 5 && clamped > 0;

  containerEl.innerHTML = `
    <div class="timer-ring-wrap ${urgent ? 'urgent' : ''}">
      <svg viewBox="0 0 112 112">
        <circle class="timer-ring-bg" cx="56" cy="56" r="${radius}"></circle>
        <circle
          class="timer-ring-progress"
          cx="56"
          cy="56"
          r="${radius}"
          stroke-dasharray="${circumference.toFixed(2)}"
          stroke-dashoffset="${offset.toFixed(2)}"
        ></circle>
      </svg>
      <div class="timer-ring-label">
        <span class="timer-seconds">${Math.ceil(clamped)}</span>
        <span class="timer-unit">SEC</span>
      </div>
    </div>
  `;
}

export function renderTeamPurseCards(containerEl, teamsObj, settings = {}, { onlyClaimed = false, myTeamId = '' } = {}) {
  if (!containerEl) return;
  let teams = Object.values(teamsObj || {});
  if (onlyClaimed) {
    const claimed = teams.filter((t) => t.ownerId);
    if (claimed.length) teams = claimed;
  }
  if (!teams.length) {
    containerEl.innerHTML = `<div class="empty-state"><h3>No teams yet</h3></div>`;
    return;
  }

  const maxSquad = Number(settings?.maxSquadSize || 25);

  containerEl.innerHTML = teams
    .sort((a, b) => Number(b.remainingPurse || 0) - Number(a.remainingPurse || 0))
    .map((team) => {
      const players = team.players && typeof team.players === 'object' ? Object.values(team.players) : [];
      const initial = Number(team.initialPurse || settings?.initialPurse || 1000000000);
      const remaining = Number(team.remainingPurse || 0);
      const pct = Math.max(0, Math.min(100, (remaining / Math.max(1, initial)) * 100));
      const color = team.color || '#f5b942';
      const isMine = myTeamId && team.teamId === myTeamId;

      const logo = team.logoUrl || './assets/placeholders/team-placeholder.svg';
      return `
        <div class="team-purse-card ${isMine ? 'mine' : ''}" style="--team-color:${escapeHtml(color)}">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <div class="team-logo-badge" style="background:${escapeHtml(color)}22;">
              <img src="${escapeHtml(logo)}" alt="${escapeHtml(team.shortName)}" loading="lazy" onerror="this.src='./assets/placeholders/team-placeholder.svg'" />
            </div>
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                ${escapeHtml(team.shortName)}${isMine ? ' (You)' : ''}
              </div>
              <div class="card-subtitle" style="font-size:0.72rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(team.ownerName || 'Open')}</div>
            </div>
          </div>
          <div>
            <div class="stat-label" style="font-size:0.62rem;">Purse Left</div>
            <div class="font-display mono" style="font-size:1.25rem;font-weight:700;color:var(--gold-400);line-height:1.1;">${formatINR(remaining)}</div>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct.toFixed(1)}%;"></div></div>
          <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-muted);">
            <span>Bought: <strong style="color:var(--text-primary);">${players.length}</strong></span>
            <span>Squad: <strong style="color:var(--text-primary);">${players.length}/${maxSquad}</strong></span>
          </div>
        </div>
      `;
    })
    .join('');
}

export function renderResultOverlay(result) {
  const existing = document.getElementById('result-overlay-root');
  if (existing) existing.remove();
  if (!result || !result.outcome) return;

  const isSold = result.outcome === 'SOLD';
  const overlay = document.createElement('div');
  overlay.id = 'result-overlay-root';
  overlay.className = 'result-overlay';
  overlay.innerHTML = `
    <div class="result-card">
      <div class="result-stamp ${isSold ? 'sold' : 'unsold'}">${isSold ? 'SOLD!' : 'UNSOLD'}</div>
      <img
        src="${escapeHtml(getPlayerPhoto(result))}"
        alt="${escapeHtml(result.playerName)}"
        onerror="this.src='./assets/placeholders/player-placeholder.svg'"
        style="width:118px;height:118px;border-radius:50%;object-fit:cover;object-position:top center;margin:0 auto 14px;border:3px solid ${isSold ? '#34d399' : '#64748b'};"
      />
      <h2 style="font-size:2rem;text-transform:uppercase;margin-bottom:4px;">${escapeHtml(result.playerName)}</h2>
      <p class="card-subtitle" style="margin-bottom:16px;">${escapeHtml(result.role)} · ${escapeHtml(result.nationality)}</p>
      ${
        isSold
          ? `
            <div style="margin-bottom:8px;">${teamChipHtml(result)}</div>
            <div class="font-display mono" style="font-size:2.4rem;font-weight:800;color:var(--gold-400);">${formatINR(result.soldPrice)}</div>
          `
          : `<div class="card-subtitle">Base price: ${formatINR(result.basePrice)}</div>`
      }
      <button id="dismiss-result-btn" class="btn btn-gold" style="margin-top:22px;">Continue</button>
    </div>
  `;
  document.body.appendChild(overlay);
  const dismiss = () => overlay.remove();
  overlay.querySelector('#dismiss-result-btn')?.addEventListener('click', dismiss);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) dismiss();
  });
  setTimeout(() => {
    if (document.getElementById('result-overlay-root') === overlay) dismiss();
  }, 5500);
}
