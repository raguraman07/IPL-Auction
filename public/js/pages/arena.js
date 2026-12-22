import { configured } from '../firebase-init.js';
import { getParticipantId, getDisplayName, getRoomIdFromUrl } from '../session.js';
import {
  subscribeConnection,
  subscribeServerTimeOffset,
  subscribeRoom,
  subscribeBidHistory,
  attachPresence,
  tryClaimCoordinatorLease,
  autoFinalizeCurrentPlayer,
  autoPickNextRandomPlayer,
  placeBid,
  sendChatMessage,
  finishAuction,
  getNextBidAmount,
} from '../room-service.js';
import {
  renderTopbar,
  updateNetworkPill,
  renderConfigBanner,
  teamChipHtml,
  renderCountdownRing,
  renderResultOverlay,
} from '../components.js';
import { escapeHtml, formatINR, formatTime, getPlayerPhoto, isOverseas, showToast, friendlyError } from '../utils.js';
import { isMuted, toggleMuted, playBidSound, playTickSound, playSoldSound, playUnsoldSound } from '../sound.js';
import { setOfflineBanner } from '../network.js';

const roomId = getRoomIdFromUrl();
const participantId = getParticipantId();
const savedName = getDisplayName();

let room = null;
let serverOffset = 0;
let bidUnsub = null;
let subscribedPlayerId = null;
let lastResultShownId = null;
let lastRevealedPlayerId = null;
let lastBidAmount = null;
let lastTickSec = null;
let timerInterval = null;
let leaseInterval = null;
let bidSubmitting = false;
let finalizeInFlight = false;
let advanceInFlight = false;

const loadingEl = document.getElementById('arena-loading');
const appEl = document.getElementById('arena-app');
const bidBtn = document.getElementById('ar-bid-btn');
const bidHint = document.getElementById('ar-bid-hint');
const photoEl = document.getElementById('ar-photo');
const muteBtn = document.getElementById('btn-mute-toggle');

photoEl.addEventListener('error', () => { photoEl.src = './assets/avatars/default.svg'; });

function syncMuteLabel() {
  muteBtn.textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
}
syncMuteLabel();
muteBtn.addEventListener('click', () => {
  toggleMuted();
  syncMuteLabel();
});

if (!configured) {
  renderConfigBanner();
  loadingEl.innerHTML = `<h3>Connection not set up</h3><p class="card-subtitle">Please check your database configuration.</p>`;
} else if (!roomId) {
  window.location.href = './index.html';
}

renderTopbar('arena', { roomId, displayName: savedName });
let isDbConnected = true;

subscribeConnection((online) => {
  isDbConnected = online;
  updateNetworkPill(online, configured);
  if (configured) setOfflineBanner(online);
  if (room) updateBidButtonState(getMyTeam(), room.currentAuction, room.settings || {});
});
subscribeServerTimeOffset((offset) => { serverOffset = offset; });

window.addEventListener('beforeunload', (e) => {
  if (room?.meta?.status === 'LIVE') { e.preventDefault(); e.returnValue = ''; }
});
window.addEventListener('pagehide', () => {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  if (leaseInterval) { clearInterval(leaseInterval); leaseInterval = null; }
});

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const target = btn.dataset.tab;
    ['activity', 'bids', 'chat', 'myteam', 'allteams'].forEach((t) => {
      document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== target);
    });
  });
});

if (configured && roomId) {
  attachPresence(roomId, participantId);
  // Periodically maintain/recover coordinator lease for smooth automatic failover
  leaseInterval = setInterval(() => {
    if (room?.meta?.status === 'LIVE') {
      tryClaimCoordinatorLease(roomId, participantId, serverOffset).catch(() => {});
    }
  }, 4000);

  subscribeRoom(roomId, (data) => {
    if (!data) {
      loadingEl.classList.remove('hidden');
      appEl.classList.add('hidden');
      loadingEl.innerHTML = `<h3>Room not found</h3><p class="card-subtitle" style="margin-bottom:14px;">This room does not exist.</p><a href="./index.html" class="btn btn-gold">Home</a>`;
      return;
    }
    if (data.meta?.status === 'WAITING') { window.location.href = `./lobby.html?room=${encodeURIComponent(roomId)}`; return; }
    if (data.meta?.status === 'COMPLETED') { window.location.href = `./results.html?room=${encodeURIComponent(roomId)}`; return; }

    room = data;
    loadingEl.classList.add('hidden');
    appEl.classList.remove('hidden');
    renderArena(data);
  });
}

function getMyTeam() {
  const me = room?.participants?.[participantId];
  if (me?.teamId && room?.teams?.[me.teamId]) return room.teams[me.teamId];
  return Object.values(room?.teams || {}).find((t) => t.ownerId === participantId) || null;
}

function setStatusBadge(status) {
  const el = document.getElementById('arena-status-badge');
  if (!el) return;
  if (status === 'SOLD') { el.className = 'badge badge-sold'; el.innerHTML = 'SOLD'; }
  else if (status === 'UNSOLD') { el.className = 'badge badge-unsold'; el.innerHTML = 'UNSOLD'; }
  else if (status === 'NEXT') { el.className = 'badge badge-blue'; el.innerHTML = 'NEXT PLAYER'; }
  else { el.className = 'badge badge-live'; el.innerHTML = '<span class="dot"></span>LIVE'; }
}

function renderArena(data) {
  const meta = data.meta || {};
  const settings = data.settings || {};
  const current = data.currentAuction || null;
  const players = Object.values(data.players || {});
  const myTeam = getMyTeam();
  const isOwner = meta.ownerId === participantId;

  renderTopbar('arena', {
    roomId,
    displayName: data.participants?.[participantId]?.displayName || savedName,
    badgeText: myTeam ? myTeam.shortName : 'Viewer',
  });
  document.getElementById('btn-end-early').classList.toggle('hidden', !isOwner);

  const sold = players.filter((p) => p.status === 'SOLD').length;
  const unsold = players.filter((p) => p.status === 'UNSOLD').length;
  document.getElementById('arena-room-name').textContent = meta.roomName || 'IPL Auction Arena';
  document.getElementById('ar-category-badge').textContent = current?.category || 'Auction';
  document.getElementById('ar-round-badge').textContent = `#${current?.roundNumber || 0}`;
  document.getElementById('ar-sold').textContent = sold;
  document.getElementById('ar-unsold').textContent = unsold;
  document.getElementById('ar-rem').textContent = Math.max(0, players.length - (sold + unsold));

  if (current?.lastResult?.historyId && current.lastResult.historyId !== lastResultShownId) {
    lastResultShownId = current.lastResult.historyId;
    renderResultOverlay(current.lastResult);
    if (current.lastResult.outcome === 'SOLD') playSoldSound();
    else playUnsoldSound();
  }

  const emptyEl = document.getElementById('ar-stage-empty');
  const contentEl = document.getElementById('ar-player-content');

  if (!current || !current.playerId || current.status === 'IDLE' || current.status === 'PICKING') {
    setStatusBadge('NEXT');
    emptyEl.classList.remove('hidden');
    contentEl.classList.add('hidden');
  } else {
    setStatusBadge(current.status === 'RESULT' ? (current.lastResult?.outcome || 'SOLD') : 'LIVE');
    emptyEl.classList.add('hidden');
    contentEl.classList.remove('hidden');

    if (lastRevealedPlayerId !== current.playerId) {
      lastRevealedPlayerId = current.playerId;
      lastBidAmount = null;
      const box = document.getElementById('ar-player-reveal-box');
      box.classList.remove('player-reveal');
      void box.offsetWidth;
      box.classList.add('player-reveal');
    }

    photoEl.src = getPlayerPhoto(current);
    const fullPlayer = data.players?.[current.playerId] || current;
    const secRole = current.secondary_role || fullPlayer.secondary_role || '';
    const batStyle = current.battingStyle || fullPlayer.battingStyle || '';
    const bowlType = current.bowling_type || fullPlayer.bowling_type || '';
    const teamsStr = Array.isArray(fullPlayer.teams) && fullPlayer.teams.length ? fullPlayer.teams.join(', ') : '';
    const roleText = [current.role, secRole, batStyle, bowlType && bowlType !== 'None' ? `${bowlType} Bowl` : '', teamsStr ? `IPL: ${teamsStr}` : '']
      .filter(Boolean)
      .join(' · ');
    document.getElementById('ar-role-badge').textContent = roleText;
    document.getElementById('ar-type-badge').textContent = current.isOverseas ? 'Overseas' : 'Indian';
    document.getElementById('ar-name').textContent = current.playerName;
    const flag = current.countryFlag || room.players?.[current.playerId]?.countryFlag || '';
    document.getElementById('ar-country').textContent = `${flag ? flag + ' ' : ''}${current.nationality || current.country || '—'}`;
    document.getElementById('ar-cat-text').textContent = current.category || '—';
    document.getElementById('ar-base').textContent = formatINR(current.basePrice);

    const bidEl = document.getElementById('ar-bid');
    document.getElementById('ar-bid-label').textContent = current.hasBids ? 'Current Highest Bid' : 'Starting Bid';
    bidEl.textContent = formatINR(current.currentBid);
    if (lastBidAmount !== null && lastBidAmount !== current.currentBid && current.hasBids) {
      bidEl.classList.remove('bid-flash');
      void bidEl.offsetWidth;
      bidEl.classList.add('bid-flash');
      playBidSound();
    }
    lastBidAmount = current.currentBid;

    const leaderLogo = document.getElementById('ar-leader-logo');
    const leaderText = document.getElementById('ar-leader');
    if (current.hasBids) {
      leaderLogo.src = current.highestBidderTeamLogo || room.teams?.[current.highestBidTeamId]?.logoUrl || './assets/placeholders/team-placeholder.svg';
      leaderLogo.classList.remove('hidden');
      leaderText.textContent = `${current.highestBidTeamShortName} · ${current.highestBidderName || room.teams?.[current.highestBidTeamId]?.ownerName || ''}`;
    } else {
      leaderLogo.classList.add('hidden');
      leaderText.textContent = 'No bids yet';
    }

    if (subscribedPlayerId !== current.playerId) {
      if (bidUnsub) bidUnsub();
      subscribedPlayerId = current.playerId;
      bidUnsub = subscribeBidHistory(roomId, current.playerId, (bids) => {
        const feed = document.getElementById('ar-bid-feed');
        if (!bids.length) {
          feed.innerHTML = `<div class="empty-state" style="padding:18px;"><p class="card-subtitle">No bids yet for this player.</p></div>`;
          return;
        }
        feed.innerHTML = bids
          .map(
            (b, i) => `
            <div class="bid-item ${i === 0 ? 'top' : ''}">
              <div style="display:flex;align-items:center;gap:8px;">
                ${teamChipHtml(b)}
                <span class="card-subtitle" style="font-size:0.78rem;">${escapeHtml(b.bidderName || '')}</span>
                <span class="mono" style="font-size:0.7rem;color:var(--text-dim);">${formatTime(b.timestamp)}</span>
              </div>
              <strong class="mono" style="color:${i === 0 ? 'var(--gold-400)' : '#fff'};">${formatINR(b.amount)}</strong>
            </div>
          `
          )
          .join('');
      });
    }
  }

  document.getElementById('ar-next-bid').textContent =
    current && current.status === 'LIVE' ? formatINR(getNextBidAmount(current, settings)) : '—';
  document.getElementById('ar-my-purse').textContent = myTeam ? formatINR(myTeam.remainingPurse) : '—';

  updateBidButtonState(myTeam, current, settings);
  renderTeamsRightPanel(data.teams, settings, myTeam?.teamId || '');
  renderActivityFeed(data.activityLogs || {});
  renderChatMessages(data.chatMessages || {});
  renderMySquad(myTeam, settings);
  renderAllTeamsSquads(data.teams, settings, myTeam?.teamId || '');
  renderUpcomingPlayers(data);
  startAutoLoop();
}

function renderTeamsRightPanel(teamsObj, settings, myTeamId) {
  const listEl = document.getElementById('ar-team-mini-list');
  const countEl = document.getElementById('ar-teams-count');
  if (!listEl || !countEl) return;
  const teams = Object.values(teamsObj || {}).sort((a, b) => Number(b.remainingPurse || 0) - Number(a.remainingPurse || 0));
  const maxSquad = Number(settings.maximumSquad || settings.maxSquadSize || 11);
  const maxOs = Number(settings.overseasLimit || settings.maxOverseas || 4);
  document.getElementById('ar-teams-count').textContent = `${teams.length} Teams`;
  document.getElementById('ar-team-mini-list').innerHTML = teams
    .map((t) => {
      const squad = t.players ? Object.values(t.players) : [];
      const count = squad.length;
      const os = squad.filter((p) => p.isOverseas || isOverseas(p)).length;
      const ind = count - os;
      const isFull = count >= maxSquad;
      const isMine = t.teamId === myTeamId;
      return `
        <div class="team-mini-card ${isMine ? 'mine' : ''}" style="--team-color:${escapeHtml(t.color || '#f5b942')}">
          <div style="display:flex;align-items:center;gap:9px;min-width:0;">
            <img src="${escapeHtml(t.logoUrl)}" alt="${escapeHtml(t.shortName)}" loading="lazy" onerror="this.src='./assets/placeholders/team-placeholder.svg'" />
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.shortName)}${isMine ? ' (You)' : ''} <span class="badge ${isFull ? 'badge-sold' : 'badge-blue'}" style="font-size:0.65rem;padding:1px 5px;margin-left:4px;">${isFull ? 'FULL' : `INCOMPLETE (${count}/${maxSquad})`}</span></div>
              <div class="card-subtitle" style="font-size:0.72rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">IND ${ind} · OS ${os}/${maxOs} · ${escapeHtml(t.ownerName || 'Open')}</div>
            </div>
          </div>
          <div class="mono" style="font-weight:700;font-size:0.9rem;color:var(--gold-400);white-space:nowrap;">${formatINR(t.remainingPurse)}</div>
        </div>
      `;
    })
    .join('');
}

function renderActivityFeed(logsObj) {
  const logs = Object.values(logsObj || {}).sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0)).slice(0, 35);
  document.getElementById('ar-activity-feed').innerHTML = logs.length
    ? logs.map((l) => `<div class="activity-row"><span>${escapeHtml(l.message)}</span><span class="mono" style="font-size:0.72rem;color:var(--text-dim);white-space:nowrap;">${formatTime(l.timestamp)}</span></div>`).join('')
    : `<div class="card-subtitle" style="padding:14px;text-align:center;">Waiting for auction events...</div>`;
}

function renderChatMessages(msgsObj) {
  const box = document.getElementById('ar-chat-messages');
  const msgs = Object.values(msgsObj || {}).sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0)).slice(-40);
  box.innerHTML = msgs.length
    ? msgs.map((m) => `<div class="chat-msg"><strong style="color:var(--gold-300);">${escapeHtml(m.displayName)}${m.teamShort ? ` (${escapeHtml(m.teamShort)})` : ''}:</strong> ${escapeHtml(m.text)}</div>`).join('')
    : `<div class="card-subtitle" style="padding:14px;text-align:center;">Say hello to your friends!</div>`;
  box.scrollTop = box.scrollHeight;
}

function renderUpcomingPlayers(data) {
  const countEl = document.getElementById('ar-upcoming-count');
  const listEl = document.getElementById('ar-upcoming-list');
  if (!countEl || !listEl) return;

  const playersMap = data?.players || {};
  const currentId = data?.currentAuction?.playerId || '';
  const rawQueue = Array.isArray(data?.auctionQueue)
    ? data.auctionQueue
    : Object.values(data?.auctionQueue || {});

  const seen = new Set();
  const upcoming = [];
  for (const pid of rawQueue) {
    if (!pid || pid === currentId || seen.has(pid)) continue;
    const p = playersMap[pid];
    if (p && p.status === 'AVAILABLE') {
      seen.add(pid);
      upcoming.push(p);
      if (upcoming.length >= 10) break;
    }
  }

  countEl.textContent = String(upcoming.length);

  listEl.innerHTML = upcoming.length
    ? upcoming
        .map(
          (p) => `
          <div style="display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--border-subtle);border-radius:10px;background:var(--bg-surface);">
            <img src="${escapeHtml(getPlayerPhoto(p))}" alt="${escapeHtml(p.name)}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex-shrink:0;" loading="lazy" onerror="this.src='./assets/avatars/default.svg'" />
            <div style="min-width:0;flex:1;">
              <div style="font-weight:700;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div>
              <div style="font-size:0.74rem;color:var(--text-muted);">${escapeHtml(p.role)} · ${escapeHtml(p.category || 'Players')}</div>
              <div class="mono" style="font-size:0.78rem;font-weight:700;">Base: ${formatINR(p.basePrice)}</div>
            </div>
          </div>
        `
        )
        .join('')
    : `<div class="card-subtitle" style="padding:10px;text-align:center;grid-column:1/-1;">No upcoming players remaining.</div>`;
}

function renderAllTeamsSquads(teamsObj, settings, myTeamId) {
  const el = document.getElementById('allteams-content');
  if (!el) return;
  const teams = Object.values(teamsObj || {}).sort((a, b) => Number(b.remainingPurse || 0) - Number(a.remainingPurse || 0));
  if (!teams.length) {
    el.innerHTML = `<div class="empty-state"><p class="card-subtitle">No participating teams found.</p></div>`;
    return;
  }
  const maxSquad = Number(settings.maximumSquad || settings.maxSquadSize || 11);
  const maxOs = Number(settings.overseasLimit || settings.maxOverseas || 4);

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
      <strong style="font-size:1rem;letter-spacing:0.04em;color:var(--gold-300);">LIVE TEAM SQUADS</strong>
      <span class="card-subtitle" style="font-size:0.8rem;">Click any purchased player to view full IPL stats</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;">
      ${teams
        .map((t) => {
          const squad = t.players ? Object.values(t.players).sort((a, b) => Number(b.soldPrice || 0) - Number(a.soldPrice || 0)) : [];
          const os = squad.filter((p) => p.isOverseas || isOverseas(p)).length;
          const ind = squad.length - os;
          const pct = maxSquad > 0 ? Math.min(100, Math.round((squad.length / maxSquad) * 100)) : 0;
          const roles = {};
          let pace = 0;
          let spin = 0;
          squad.forEach((p) => {
            roles[p.role] = (roles[p.role] || 0) + 1;
            if (p.bowling_type === 'Pace') pace++;
            else if (p.bowling_type === 'Spin') spin++;
          });
          const isMine = t.teamId === myTeamId;
          return `
            <div class="card" style="padding:14px;border-top:3px solid ${escapeHtml(t.color || '#f5b942')};background:rgba(15,23,42,0.65);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <img src="${escapeHtml(t.logoUrl)}" alt="${escapeHtml(t.shortName)}" style="width:36px;height:36px;object-fit:contain;" loading="lazy" onerror="this.src='./assets/placeholders/team-placeholder.svg'" />
                  <div style="min-width:0;">
                    <div style="font-weight:700;font-size:0.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.name)}${isMine ? ' (You)' : ''}</div>
                    <div class="card-subtitle" style="font-size:0.75rem;">${escapeHtml(t.ownerName || 'Open')}</div>
                  </div>
                </div>
                <div class="mono" style="font-weight:700;color:var(--gold-400);white-space:nowrap;">${formatINR(t.remainingPurse)}</div>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;font-size:0.74rem;color:var(--text-muted);margin-bottom:10px;">
                <span class="badge ${squad.length >= maxSquad ? 'badge-sold' : 'badge-blue'}" style="font-size:0.7rem;">Squad: ${squad.length}/${maxSquad} (${pct}%)</span>
                <span>IND ${ind}</span> · <span>OS ${os}/${maxOs}</span> · <span>Bat ${roles.Batter || 0}</span> · <span>AR ${roles['All-rounder'] || 0}</span> · <span>WK ${roles.Wicketkeeper || 0}</span> · <span>Pace ${pace}</span> · <span>Spin ${spin}</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow-y:auto;">
                ${
                  squad.length
                    ? squad
                        .map(
                          (p, idx) => `
                          <button type="button" class="allteam-player-btn" data-pid="${escapeHtml(p.playerId)}" style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.08);background:rgba(255,255,255,0.03);color:#fff;cursor:pointer;text-align:left;width:100%;">
                            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                              <span class="mono" style="font-size:0.72rem;color:var(--text-dim);">${idx + 1}.</span>
                              <img src="${escapeHtml(getPlayerPhoto(p))}" alt="${escapeHtml(p.name)}" style="width:26px;height:26px;border-radius:50%;object-fit:cover;" loading="lazy" onerror="this.src='./assets/avatars/default.svg'" />
                              <div style="min-width:0;">
                                <div style="font-weight:600;font-size:0.82rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div>
                                <div style="font-size:0.7rem;color:var(--text-muted);">${escapeHtml(p.role)} · ${escapeHtml(p.nationality || p.country || '')}</div>
                              </div>
                            </div>
                            <span class="mono" style="font-weight:700;font-size:0.8rem;color:var(--gold-300);white-space:nowrap;">${formatINR(p.soldPrice)}</span>
                          </button>
                        `
                        )
                        .join('')
                    : `<div class="card-subtitle" style="font-size:0.8rem;padding:10px 0;text-align:center;">No players purchased yet.</div>`
                }
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  el.querySelectorAll('.allteam-player-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.pid;
      const player = pid ? room?.players?.[pid] : null;
      if (player) openPlayerStatsModal(player);
    });
  });
}

function renderMySquad(myTeam, settings) {
  const el = document.getElementById('myteam-content');
  if (!myTeam) { el.innerHTML = `<div class="empty-state"><p class="card-subtitle">No team assigned.</p></div>`; return; }
  const squad = myTeam.players ? Object.values(myTeam.players) : [];
  const os = squad.filter((p) => p.isOverseas || isOverseas(p)).length;
  const maxSquad = Number(settings.maximumSquad || settings.maxSquadSize || 11);
  const maxOs = Number(settings.overseasLimit || settings.maxOverseas || 4);

  const roles = {};
  let paceBowlers = 0;
  let spinBowlers = 0;
  squad.forEach((p) => {
    roles[p.role] = (roles[p.role] || 0) + 1;
    if (p.role === 'Bowler' || p.bowling_type === 'Pace' || p.bowling_type === 'Spin') {
      if (p.bowling_type === 'Pace') paceBowlers++;
      else if (p.bowling_type === 'Spin') spinBowlers++;
    }
  });
  const ind = squad.length - os;
  const completionPct = maxSquad > 0 ? Math.min(100, Math.round((squad.length / maxSquad) * 100)) : 0;
  const warnings = [];
  if ((roles.Wicketkeeper || 0) === 0) warnings.push('No Wicketkeeper');
  if (paceBowlers === 0) warnings.push('No Specialist Pace Bowler');
  if (spinBowlers === 0) warnings.push('No Specialist Spinner');
  if ((roles.Batter || 0) < 3) warnings.push('Too Few Batters (<3)');
  if (squad.length >= maxSquad) warnings.push(`Squad Full (${maxSquad}/${maxSquad})`);
  if (os >= maxOs) warnings.push(`Overseas Limit Reached (${maxOs}/${maxOs})`);

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
      <div>
        <strong>${escapeHtml(myTeam.name)}</strong>
        <span class="card-subtitle" style="margin-left:8px;">Total ${squad.length}/${maxSquad} (${completionPct}%) · IND ${ind} · OS ${os}/${maxOs} · Bat ${roles.Batter || 0} · AR ${roles['All-rounder'] || 0} · WK ${roles.Wicketkeeper || 0} · Pace ${paceBowlers} · Spin ${spinBowlers}</span>
      </div>
      <span class="mono" style="color:var(--gold-400);font-weight:700;">Spent: ${formatINR(myTeam.totalSpent || 0)} · Left: ${formatINR(myTeam.remainingPurse)}</span>
    </div>
    ${
      warnings.length
        ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">${warnings.map((w) => `<span class="badge badge-unsold" style="font-size:0.72rem;">⚠ ${escapeHtml(w)}</span>`).join('')}</div>`
        : ''
    }
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>Player</th><th>Role</th><th>Country</th><th>Price</th></tr></thead>
        <tbody>
          ${
            squad.length
              ? squad
                  .sort((a, b) => Number(b.soldPrice || 0) - Number(a.soldPrice || 0))
                  .map((p) => `<tr><td><div class="squad-player-cell"><img class="squad-player-avatar" src="${escapeHtml(getPlayerPhoto(p))}" alt="${escapeHtml(p.name)}" loading="lazy" onerror="this.src='./assets/avatars/default.svg'" /><strong>${escapeHtml(p.name)}</strong></div></td><td>${escapeHtml(p.role)}</td><td>${escapeHtml(p.nationality || p.country || '')}${p.isOverseas ? ' <span class="badge badge-blue">OS</span>' : ''}</td><td class="mono" style="color:var(--gold-300);font-weight:700;">${formatINR(p.soldPrice)}</td></tr>`)
                  .join('')
              : `<tr><td colspan="4" class="card-subtitle" style="text-align:center;padding:18px;">No players bought yet.</td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;
}

function updateBidButtonState(myTeam, current, settings) {
  if (!myTeam) { bidBtn.disabled = true; bidBtn.textContent = 'Watching Live'; bidHint.textContent = ''; return; }
  if (!current || !current.playerId || current.status !== 'LIVE') {
    bidBtn.disabled = true;
    bidBtn.textContent = current?.status === 'RESULT' ? 'Next player soon...' : 'Waiting...';
    bidHint.textContent = '';
    return;
  }

  const nextBid = getNextBidAmount(current, settings);
  const squad = myTeam.players ? Object.values(myTeam.players) : [];
  const osCount = squad.filter((p) => p.isOverseas || isOverseas(p)).length;
  const expired = current.countdownDeadline && Date.now() + serverOffset >= Number(current.countdownDeadline);

  if (!navigator.onLine || !isDbConnected) {
    bidBtn.disabled = true;
    bidBtn.textContent = 'Offline — Reconnecting...';
    bidHint.textContent = 'Bidding is paused until connection returns.';
    return;
  }
  if (bidSubmitting) { bidBtn.disabled = true; bidBtn.textContent = 'Placing Bid...'; return; }
  bidBtn.textContent = `Place Bid · ${formatINR(nextBid)}`;

  if (expired) { bidBtn.disabled = true; bidHint.textContent = 'Time is up! Finalizing...'; }
  else if (current.highestBidTeamId === myTeam.teamId) { bidBtn.disabled = true; bidHint.textContent = 'You hold the highest bid!'; }
  else if (squad.length >= Number(settings.maximumSquad || settings.maxSquadSize || 11)) { bidBtn.disabled = true; bidHint.textContent = 'Your squad is already full (11/11).'; }
  else if (current.isOverseas && osCount >= Number(settings.overseasLimit || settings.maxOverseas || 4)) { bidBtn.disabled = true; bidHint.textContent = 'Overseas player limit reached (4/4).'; }
  else if (nextBid > Number(myTeam.remainingPurse || 0)) { bidBtn.disabled = true; bidHint.textContent = 'Insufficient remaining purse.'; }
  else { bidBtn.disabled = false; bidHint.textContent = `Purse left after bid: ${formatINR(Number(myTeam.remainingPurse) - nextBid)}`; }
}

function startAutoLoop() {
  if (timerInterval) return;
  timerInterval = setInterval(async () => {
    const current = room?.currentAuction;
    if (!room || room.meta?.status !== 'LIVE' || !current) return;
    const serverNow = Date.now() + serverOffset;
    const totalSec = Number(current.timerSeconds || room?.settings?.auctionDuration || 12);
    const leaseExpired = !room.meta?.coordinatorLeaseUntil || serverNow > Number(room.meta.coordinatorLeaseUntil);
    const shouldCoordinate = room.meta?.coordinatorId === participantId || leaseExpired;

    if (current.status === 'LIVE' && current.playerId) {
      const remSec = Math.max(0, (Number(current.countdownDeadline || 0) - serverNow) / 1000);
      renderCountdownRing(document.getElementById('ar-timer-ring'), remSec, totalSec);

      const ceilSec = Math.ceil(remSec);
      if (ceilSec <= 5 && ceilSec > 0 && ceilSec !== lastTickSec) {
        lastTickSec = ceilSec;
        try { playTickSound(); } catch (_) {}
      }

      if (remSec <= 0 && !finalizeInFlight && shouldCoordinate) {
        finalizeInFlight = true;
        updateBidButtonState(getMyTeam(), current, room.settings || {});
        try { await autoFinalizeCurrentPlayer(roomId, current.playerId, serverOffset); }
        catch (err) { console.warn('[AutoFinalize]', err); }
        finally { finalizeInFlight = false; }
      }
    } else if (current.status === 'RESULT') {
      const remNext = Math.max(0, (Number(current.nextPlayerAt || 0) - serverNow) / 1000);
      renderCountdownRing(document.getElementById('ar-timer-ring'), remNext, 4.5);

      if (current.nextPlayerAt && serverNow >= Number(current.nextPlayerAt) && !advanceInFlight && shouldCoordinate) {
        advanceInFlight = true;
        try { await autoPickNextRandomPlayer(roomId, Number(current.roundNumber || 0), serverOffset); }
        catch (err) { console.warn('[AutoNext]', err); }
        finally { advanceInFlight = false; }
      }
    } else if (
      (current.status === 'IDLE' || (current.status === 'PICKING' && serverNow - Number(current.updatedAt || 0) > 5000)) &&
      !advanceInFlight &&
      shouldCoordinate
    ) {
      advanceInFlight = true;
      try { await autoPickNextRandomPlayer(roomId, Number(current.roundNumber || 0), serverOffset); }
      catch (err) { console.warn('[AutoStart]', err); }
      finally { advanceInFlight = false; }
    }
  }, 180);
}

bidBtn.addEventListener('click', async () => {
  if (!navigator.onLine || !isDbConnected) {
    showToast('You are offline. Cannot place bid until reconnected.', 'error');
    return;
  }
  const myTeam = getMyTeam();
  const current = room?.currentAuction;
  if (!myTeam || !current?.playerId || current.status !== 'LIVE' || bidSubmitting) return;
  const nextBid = getNextBidAmount(current, room.settings);
  bidSubmitting = true;
  updateBidButtonState(myTeam, current, room.settings || {});
  navigator.vibrate?.(35);
  try {
    await placeBid({
      roomId,
      participantId,
      teamId: myTeam.teamId,
      expectedPlayerId: current.playerId,
      amount: nextBid,
      serverOffsetMs: serverOffset,
    });
    showToast(`Bid placed: ${formatINR(nextBid)}!`, 'success');
  } catch (err) {
    showToast(friendlyError(err), 'error');
  } finally {
    bidSubmitting = false;
    updateBidButtonState(getMyTeam(), room?.currentAuction, room?.settings || {});
  }
});

document.getElementById('ar-chat-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('ar-chat-input');
  const text = input.value.trim();
  if (!text) return;
  const myTeam = getMyTeam();
  input.value = '';
  try {
    await sendChatMessage(roomId, participantId, room?.participants?.[participantId]?.displayName || savedName, myTeam?.shortName || '', text);
  } catch (err) {
    showToast(friendlyError(err), 'error');
  }
});

document.getElementById('btn-end-early').addEventListener('click', async () => {
  if (!confirm('Finish the auction now and show Final Results to everyone?')) return;
  try { await finishAuction(roomId); } catch (err) { showToast(friendlyError(err), 'error'); }
});

document.getElementById('btn-leave-arena').addEventListener('click', () => {
  if (confirm('Leave this live auction and return to the Home page?')) {
    window.location.href = './index.html';
  }
});

/* ---------- Player Career Statistics Modal (Test / ODI / T20I) ---------- */
let activeStatsPlayer = null;
let activeStatsFmt = 'test';

function renderStatsFormat(player, fmt) {
  const body = document.getElementById('st-format-body');
  const fmtData = player?.stats?.[fmt];
  const val = (v) => (v === null || v === undefined || v === '' ? '—' : v);

  if (!fmtData) {
    const teamsList = Array.isArray(player?.teams) && player.teams.length ? player.teams.join(', ') : '—';
    const seasonsList = Array.isArray(player?.seasons_played) && player.seasons_played.length
      ? `${player.seasons_played[0]}–${player.seasons_played[player.seasons_played.length - 1]} (${player.seasons_played.length})`
      : '—';
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:0.82rem;color:var(--text-muted);">
          <span><strong>IPL Teams:</strong> ${escapeHtml(teamsList)}</span>
          <span>·</span>
          <span><strong>Seasons:</strong> ${escapeHtml(seasonsList)}</span>
        </div>
        <div>
          <strong style="font-size:0.86rem;color:var(--gold-300);">IPL Batting</strong>
          <div class="table-wrap" style="margin-top:6px;">
            <table class="data-table">
              <thead><tr><th>Mat</th><th>Runs</th><th>HS</th><th>Avg</th><th>SR</th></tr></thead>
              <tbody><tr>
                <td class="mono">${val(player?.matches)}</td>
                <td class="mono" style="color:var(--gold-300);font-weight:700;">${val(player?.runs)}</td>
                <td class="mono">${val(player?.highest_score)}</td>
                <td class="mono">${val(player?.average)}</td>
                <td class="mono">${val(player?.strike_rate)}</td>
              </tr></tbody>
            </table>
          </div>
        </div>
        <div>
          <strong style="font-size:0.86rem;color:var(--blue-400);">IPL Bowling</strong>
          <div class="table-wrap" style="margin-top:6px;">
            <table class="data-table">
              <thead><tr><th>Wkts</th><th>Econ</th><th>Best</th></tr></thead>
              <tbody><tr>
                <td class="mono" style="color:#6ee7b7;font-weight:700;">${val(player?.wickets)}</td>
                <td class="mono">${val(player?.economy)}</td>
                <td class="mono">${val(player?.best_bowling)}</td>
              </tr></tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    return;
  }
  const b = fmtData.batting;
  const bw = fmtData.bowling;

  body.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      ${
        b
          ? `
        <div>
          <strong style="font-size:0.86rem;color:var(--gold-300);">Batting</strong>
          <div class="table-wrap" style="margin-top:6px;">
            <table class="data-table">
              <thead><tr><th>Mat</th><th>Inn</th><th>Runs</th><th>HS</th><th>Avg</th><th>SR</th><th>100s</th><th>50s</th></tr></thead>
              <tbody><tr>
                <td class="mono">${val(b.matches)}</td><td class="mono">${val(b.innings)}</td>
                <td class="mono" style="color:var(--gold-300);font-weight:700;">${val(b.runs)}</td>
                <td class="mono">${val(b.highestScore)}</td><td class="mono">${val(b.average)}</td>
                <td class="mono">${val(b.strikeRate)}</td><td class="mono">${val(b.hundreds)}</td><td class="mono">${val(b.fifties)}</td>
              </tr></tbody>
            </table>
          </div>
        </div>`
          : ''
      }
      ${
        bw
          ? `
        <div>
          <strong style="font-size:0.86rem;color:var(--blue-400);">Bowling</strong>
          <div class="table-wrap" style="margin-top:6px;">
            <table class="data-table">
              <thead><tr><th>Wkts</th><th>Avg</th><th>Econ</th><th>SR</th><th>Best</th><th>5W</th></tr></thead>
              <tbody><tr>
                <td class="mono" style="color:#6ee7b7;font-weight:700;">${val(bw.wickets)}</td>
                <td class="mono">${val(bw.average)}</td><td class="mono">${val(bw.economy)}</td>
                <td class="mono">${val(bw.strikeRate)}</td><td class="mono">${val(bw.bestBowling)}</td>
                <td class="mono">${val(bw.fiveWickets)}</td>
              </tr></tbody>
            </table>
          </div>
        </div>`
          : ''
      }
    </div>
  `;
}

function openPlayerStatsModal(player) {
  if (!player) return;
  activeStatsPlayer = player;
  activeStatsFmt = 'test';

  document.getElementById('st-avatar').src = getPlayerPhoto(player);
  document.getElementById('st-name').textContent = player.name;
  document.getElementById('st-meta').textContent = `${player.countryFlag || ''} ${player.country || player.nationality} · ${player.role}`;
  document.getElementById('st-bat-style').textContent = player.battingStyle || '—';
  document.getElementById('st-bowl-style').textContent = player.bowlingStyle || '—';
  document.getElementById('st-career').textContent = player.ipl_experience || player.careerYears || '—';
  document.getElementById('st-status').textContent = Array.isArray(player.teams) ? player.teams.join(', ') : (player.careerStatus || '—');
  document.getElementById('st-retrieved').textContent = `Stats retrieved: ${player.statsRetrievedAt || '—'}`;
  const link = document.getElementById('st-source-link');
  link.href = player.statsSourceUrl || '#';
  link.classList.toggle('hidden', !player.statsSourceUrl);

  document.querySelectorAll('#stats-format-tabs .tab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.fmt === 'test');
  });
  renderStatsFormat(player, 'test');
  document.getElementById('stats-modal').classList.remove('hidden');
}

document.getElementById('btn-player-stats')?.addEventListener('click', () => {
  const pid = room?.currentAuction?.playerId;
  const player = pid ? room?.players?.[pid] : null;
  openPlayerStatsModal(player);
});

document.querySelectorAll('#stats-format-tabs .tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#stats-format-tabs .tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeStatsFmt = btn.dataset.fmt;
    if (activeStatsPlayer) renderStatsFormat(activeStatsPlayer, activeStatsFmt);
  });
});

document.getElementById('st-close-btn')?.addEventListener('click', () => {
  document.getElementById('stats-modal').classList.add('hidden');
});
document.getElementById('stats-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'stats-modal') e.target.classList.add('hidden');
});
