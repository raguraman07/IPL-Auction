import { configured } from '../firebase-init.js';
import { getDisplayName, getRoomIdFromUrl } from '../session.js';
import { subscribeConnection, subscribeRoom } from '../room-service.js';
import { renderTopbar, updateNetworkPill, renderConfigBanner } from '../components.js';
import { escapeHtml, formatINR, isOverseas, downloadCSV, showToast, getPlayerPhoto } from '../utils.js';
import { setOfflineBanner } from '../network.js';

const roomId = getRoomIdFromUrl();
const displayName = getDisplayName();

const loadingEl = document.getElementById('results-loading');
const appEl = document.getElementById('results-app');
let latestRoom = null;

if (!configured) {
  renderConfigBanner();
  loadingEl.innerHTML = `<h3>Connection not set up</h3><p class="card-subtitle">Please check your database configuration.</p>`;
} else if (!roomId) {
  window.location.href = './index.html';
}

renderTopbar('results', { roomId, displayName });
subscribeConnection((online) => updateNetworkPill(online, configured));

if (configured && roomId) {
  subscribeRoom(roomId, (room) => {
    if (!room) {
      loadingEl.innerHTML = `<h3>Room not found</h3><p class="card-subtitle" style="margin-bottom:14px;">This room does not exist.</p><a href="./index.html" class="btn btn-gold">Home</a>`;
      return;
    }
    latestRoom = room;
    loadingEl.classList.add('hidden');
    appEl.classList.remove('hidden');
    renderResults(room);
  });
}

function renderResults(room) {
  document.getElementById('res-room-name').textContent = `${room.meta?.roomName || 'Auction'} — Final Results`;

  const players = Object.values(room.players || {});
  const soldPlayers = players.filter((p) => p.status === 'SOLD');
  const unsoldPlayers = players.filter((p) => p.status === 'UNSOLD');
  const teams = Object.values(room.teams || {});
  const totalSpend = teams.reduce((sum, t) => sum + Number(t.totalSpent || 0), 0);
  const topBuy = [...soldPlayers].sort((a, b) => Number(b.soldPrice || 0) - Number(a.soldPrice || 0))[0];

  document.getElementById('res-sold').textContent = soldPlayers.length;
  document.getElementById('res-unsold').textContent = unsoldPlayers.length;
  document.getElementById('res-spend').textContent = formatINR(totalSpend);
  document.getElementById('res-top-buy').textContent = topBuy ? `${topBuy.name} (${formatINR(topBuy.soldPrice)})` : '—';
  document.getElementById('res-unsold-badge').textContent = `${unsoldPlayers.length} Unsold`;

  document.getElementById('res-teams-heading').textContent = `All ${teams.length} Team Squads`;

  // Squad Comparison Table
  document.getElementById('res-compare-tbody').innerHTML = teams
    .map((t) => {
      const squad = t.players ? Object.values(t.players) : [];
      const os = squad.filter((p) => p.isOverseas || isOverseas(p)).length;
      const rc = { Batter: 0, Bowler: 0, 'All-rounder': 0, Wicketkeeper: 0 };
      squad.forEach((p) => { rc[p.role] = (rc[p.role] || 0) + 1; });
      return `
        <tr>
          <td><strong>${escapeHtml(t.shortName)}</strong></td>
          <td class="card-subtitle">${escapeHtml(t.ownerName || '—')}</td>
          <td class="mono">${squad.length}</td>
          <td class="mono">${rc.Batter}</td>
          <td class="mono">${rc.Bowler}</td>
          <td class="mono">${rc['All-rounder']}</td>
          <td class="mono">${rc.Wicketkeeper}</td>
          <td class="mono">${os}</td>
          <td class="mono">${formatINR(t.totalSpent || 0)}</td>
          <td class="mono" style="color:var(--gold-400);font-weight:700;">${formatINR(t.remainingPurse)}</td>
        </tr>
      `;
    })
    .join('');

  // All participating teams
  const squadsGrid = document.getElementById('res-squads-grid');
  squadsGrid.innerHTML = teams
    .map((t) => {
      const squad = t.players ? Object.values(t.players) : [];
      const os = squad.filter((p) => p.isOverseas || isOverseas(p)).length;
      return `
        <div class="card" style="border-top:3px solid ${escapeHtml(t.color || '#f5b942')};">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${escapeHtml(t.logoUrl)}" alt="${escapeHtml(t.shortName)}" loading="lazy" style="width:44px;height:44px;object-fit:contain;" onerror="this.src='./assets/placeholders/team-placeholder.svg'" />
              <div>
                <strong style="font-size:1.1rem;font-family:var(--font-display);">${escapeHtml(t.name)}</strong>
                <div class="card-subtitle">${escapeHtml(t.ownerName || 'No owner')} · ${squad.length} players (${os} overseas)</div>
              </div>
            </div>
          </div>
          <div class="stats-grid" style="grid-template-columns:1fr 1fr;margin-bottom:12px;">
            <div class="stat-card" style="padding:10px 12px;">
              <span class="stat-label" style="font-size:0.65rem;">Total Spent</span>
              <span class="mono" style="font-weight:700;font-size:1rem;">${formatINR(t.totalSpent || 0)}</span>
            </div>
            <div class="stat-card" style="padding:10px 12px;">
              <span class="stat-label" style="font-size:0.65rem;">Purse Left</span>
              <span class="mono" style="font-weight:700;font-size:1rem;color:var(--gold-400);">${formatINR(t.remainingPurse)}</span>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Player</th><th>Role</th><th>Price</th></tr></thead>
              <tbody>
                ${
                  squad.length
                    ? squad
                        .sort((a, b) => Number(b.soldPrice || 0) - Number(a.soldPrice || 0))
                        .map((p) => `<tr><td><div class="squad-player-cell"><img class="squad-player-avatar" src="${escapeHtml(getPlayerPhoto(p))}" alt="${escapeHtml(p.name)}" loading="lazy" onerror="this.src='./assets/placeholders/player-placeholder.svg'" /><span>${escapeHtml(p.name)}</span>${p.isOverseas ? ' <span class="badge badge-blue">OS</span>' : ''}</div></td><td class="card-subtitle">${escapeHtml(p.role)}</td><td class="mono" style="color:var(--gold-300);">${formatINR(p.soldPrice)}</td></tr>`)
                        .join('')
                    : `<tr><td colspan="3" class="card-subtitle" style="text-align:center;padding:12px;">No players purchased</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>
      `;
    })
    .join('');

  // Unsold table
  const unsoldBody = document.getElementById('res-unsold-tbody');
  unsoldBody.innerHTML = unsoldPlayers.length
    ? unsoldPlayers
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(
          (p) => `<tr><td><div class="squad-player-cell"><img class="squad-player-avatar" src="${escapeHtml(getPlayerPhoto(p))}" alt="${escapeHtml(p.name)}" loading="lazy" onerror="this.src='./assets/placeholders/player-placeholder.svg'" /><strong>${escapeHtml(p.name)}</strong></div></td><td>${escapeHtml(p.role)}</td><td>${escapeHtml(p.nationality)}</td><td class="mono">${escapeHtml(p.age)}</td><td class="mono">${formatINR(p.basePrice)}</td></tr>`
        )
        .join('')
    : `<tr><td colspan="5" class="card-subtitle" style="text-align:center;padding:20px;">No unsold players yet.</td></tr>`;
}

document.getElementById('btn-share-results')?.addEventListener('click', async () => {
  if (!latestRoom) return;
  const url = window.location.href;
  const text = `Check out our IPL Auction Arena results for "${latestRoom.meta?.roomName || roomId}"!`;
  if (navigator.share) { try { await navigator.share({ title: 'IPL Auction Arena Results', text, url }); return; } catch {} }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); showToast('Results link copied!', 'success'); }
  catch { showToast(url, 'info'); }
});

document.getElementById('btn-export-csv').addEventListener('click', () => {
  if (!latestRoom) return;
  const rows = [];
  const teams = latestRoom.teams || {};
  Object.values(latestRoom.players || {}).forEach((p) => {
    const t = p.soldToTeamId ? teams[p.soldToTeamId] : null;
    rows.push([p.playerId, p.name, p.nationality, p.age, p.role, p.basePrice, p.status, t ? t.shortName : '', t ? t.ownerName : '', p.soldPrice || 0]);
  });
  downloadCSV(
    `IPL-Auction-${roomId}-Results.csv`,
    ['PlayerID', 'Name', 'Nationality', 'Age', 'Role', 'BasePrice', 'Status', 'Team', 'Owner', 'SoldPrice'],
    rows
  );
  showToast('Results downloaded as CSV!', 'success');
});
