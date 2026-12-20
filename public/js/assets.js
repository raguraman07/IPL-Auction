/**
 * Local Asset Management System — IPL Auction Arena (10 IPL 2026 Franchises)
 * Zero Firebase Storage dependencies.
 */

export const LOCAL_PLAYERS_DIR = './assets/avatars/';
export const LOCAL_TEAMS_DIR = './assets/teams/';
export const DEFAULT_PLAYER_ASSET = './assets/avatars/default.svg';
export const DEFAULT_TEAM_ASSET = './assets/placeholders/team-placeholder.svg';

export const ROLE_AVATARS = {
  Batter: './assets/avatars/batter.svg',
  Bowler: './assets/avatars/bowler.svg',
  'All-rounder': './assets/avatars/allrounder.svg',
  Wicketkeeper: './assets/avatars/wicketkeeper.svg',
};

export const LOCAL_TEAM_LOGOS = [
  { id: 'csk',  label: 'Chennai Super Kings',         shortName: 'CSK',  path: './assets/teams/csk.png' },
  { id: 'mi',   label: 'Mumbai Indians',              shortName: 'MI',   path: './assets/teams/mi.png' },
  { id: 'rcb',  label: 'Royal Challengers Bengaluru', shortName: 'RCB',  path: './assets/teams/rcb.png' },
  { id: 'kkr',  label: 'Kolkata Knight Riders',       shortName: 'KKR',  path: './assets/teams/kkr.png' },
  { id: 'rr',   label: 'Rajasthan Royals',            shortName: 'RR',   path: './assets/teams/rr.png' },
  { id: 'srh',  label: 'Sunrisers Hyderabad',         shortName: 'SRH',  path: './assets/teams/srh.png' },
  { id: 'dc',   label: 'Delhi Capitals',              shortName: 'DC',   path: './assets/teams/dc.png' },
  { id: 'pbks', label: 'Punjab Kings',                shortName: 'PBKS', path: './assets/teams/pbks.png' },
  { id: 'gt',   label: 'Gujarat Titans',              shortName: 'GT',   path: './assets/teams/gt.png' },
  { id: 'lsg',  label: 'Lucknow Super Giants',        shortName: 'LSG',  path: './assets/teams/lsg.png' },
];

export function slugifyAssetName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeAssetPath(rawPath) {
  const trimmed = String(rawPath || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('./') || trimmed.startsWith('/')) {
    return trimmed;
  }
  if (trimmed.startsWith('assets/')) return `./${trimmed}`;
  return trimmed;
}

export function resolvePlayerImage(player) {
  const normalized = normalizeAssetPath(player?.photoUrl);
  if (normalized && normalized.includes('assets/avatars/')) return normalized;
  return ROLE_AVATARS[player?.role] || DEFAULT_PLAYER_ASSET;
}

export function resolveTeamLogo(team) {
  return normalizeAssetPath(team?.logoUrl) || DEFAULT_TEAM_ASSET;
}
