/**
 * Upgrades public/data/teams.json to all 10 IPL 2026 franchises (PNG emblems)
 * and enriches public/data/players.json with the 6 auction categories:
 *   Marquee | Batters | All-rounders | Wicketkeepers | Fast Bowlers | Spin Bowlers
 * Preserves all existing real downloaded CC/PD player portrait paths!
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');

const teams = [
  { teamId: 'csk',  name: 'Chennai Super Kings',          shortName: 'CSK',  color: '#f9cd05', logoUrl: './assets/teams/csk.png' },
  { teamId: 'mi',   name: 'Mumbai Indians',               shortName: 'MI',   color: '#0066cc', logoUrl: './assets/teams/mi.png' },
  { teamId: 'rcb',  name: 'Royal Challengers Bengaluru',  shortName: 'RCB',  color: '#dc2626', logoUrl: './assets/teams/rcb.png' },
  { teamId: 'kkr',  name: 'Kolkata Knight Riders',        shortName: 'KKR',  color: '#7c3aed', logoUrl: './assets/teams/kkr.png' },
  { teamId: 'rr',   name: 'Rajasthan Royals',             shortName: 'RR',   color: '#ec4899', logoUrl: './assets/teams/rr.png' },
  { teamId: 'srh',  name: 'Sunrisers Hyderabad',          shortName: 'SRH',  color: '#f97316', logoUrl: './assets/teams/srh.png' },
  { teamId: 'dc',   name: 'Delhi Capitals',               shortName: 'DC',   color: '#2563eb', logoUrl: './assets/teams/dc.png' },
  { teamId: 'pbks', name: 'Punjab Kings',                 shortName: 'PBKS', color: '#dc2626', logoUrl: './assets/teams/pbks.png' },
  { teamId: 'gt',   name: 'Gujarat Titans',               shortName: 'GT',   color: '#0ea5e9', logoUrl: './assets/teams/gt.png' },
  { teamId: 'lsg',  name: 'Lucknow Super Giants',         shortName: 'LSG',  color: '#06b6d4', logoUrl: './assets/teams/lsg.png' },
];

const marqueeNames = new Set([
  'Virat Kohli', 'Rohit Sharma', 'MS Dhoni', 'Jasprit Bumrah', 'Hardik Pandya',
  'Rishabh Pant', 'KL Rahul', 'Shubman Gill', 'Suryakumar Yadav', 'Ravindra Jadeja',
  'Pat Cummins', 'Mitchell Starc', 'Rashid Khan', 'Travis Head', 'Jos Buttler',
  'Heinrich Klaasen', 'Nicholas Pooran', 'Andre Russell',
]);

const spinBowlers = new Set([
  'Kuldeep Yadav', 'Yuzvendra Chahal', 'Varun Chakravarthy', 'Ravi Bishnoi',
  'Ravichandran Ashwin', 'Sai Kishore', 'Suyash Sharma', 'Rahul Chahar',
  'Karn Sharma', 'Piyush Chawla', 'Adam Zampa', 'Rashid Khan', 'Noor Ahmad',
]);

const existingPlayers = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'players.json'), 'utf8'));
const upgradedPlayers = existingPlayers.map((p) => {
  let category = 'Batters';
  if (marqueeNames.has(p.name)) {
    category = 'Marquee';
  } else if (p.role === 'Batter') {
    category = 'Batters';
  } else if (p.role === 'All-rounder') {
    category = 'All-rounders';
  } else if (p.role === 'Wicketkeeper') {
    category = 'Wicketkeepers';
  } else if (p.role === 'Bowler') {
    category = spinBowlers.has(p.name) ? 'Spin Bowlers' : 'Fast Bowlers';
  }
  return {
    ...p,
    category,
    isOverseas: String(p.nationality || '').toLowerCase() !== 'india',
    status: 'AVAILABLE',
  };
});

fs.writeFileSync(path.join(DATA_DIR, 'teams.json'), JSON.stringify(teams, null, 2), 'utf8');
fs.writeFileSync(path.join(DATA_DIR, 'players.json'), JSON.stringify(upgradedPlayers, null, 2), 'utf8');

const counts = {};
upgradedPlayers.forEach((p) => { counts[p.category] = (counts[p.category] || 0) + 1; });
console.log('Upgraded teams.json (10 franchises) and players.json (150 players):', counts);
