/**
 * Generates 60 fictional dummy cricket players across all 6 auction categories:
 *   Marquee (10) | Batters (10) | All-rounders (10) | Wicketkeepers (10) | Fast Bowlers (10) | Spin Bowlers (10)
 *
 * Uses role-specific local SVG dummy avatars (NO real cricketer names or photos).
 */

const fs = require('fs');
const path = require('path');

const AVATARS = {
  Batter: './assets/avatars/batter.svg',
  Bowler: './assets/avatars/bowler.svg',
  'All-rounder': './assets/avatars/allrounder.svg',
  Wicketkeeper: './assets/avatars/wicketkeeper.svg',
};

const rawPlayers = [
  // Marquee (10)
  ['Aarav Menon',        'India',        29, 'Batter',       'Marquee',       20000000],
  ['Vikramaditya Rao',   'India',        31, 'All-rounder',  'Marquee',       20000000],
  ['Liam Caldwell',      'Australia',    28, 'All-rounder',  'Marquee',       20000000],
  ['Rohan Deshmukh',     'India',        27, 'Wicketkeeper', 'Marquee',       20000000],
  ['Daniel Mercer',      'England',      30, 'Batter',       'Marquee',       20000000],
  ['Karanveer Gill',     'India',        26, 'Bowler',       'Marquee',       20000000],
  ['Thando Mokoena',     'South Africa', 29, 'Bowler',       'Marquee',       20000000],
  ['Siddharth Nair',     'India',        28, 'Batter',       'Marquee',       15000000],
  ['Noah Gallagher',     'New Zealand',  31, 'All-rounder',  'Marquee',       15000000],
  ['Zain Qureshi',       'Afghanistan',  25, 'Bowler',       'Marquee',       15000000],

  // Batters (10)
  ['Pranav Kulkarni',    'India',        24, 'Batter',       'Batters',       10000000],
  ['Ishaan Malhotra',    'India',        26, 'Batter',       'Batters',       10000000],
  ['Devraj Chawla',      'India',        23, 'Batter',       'Batters',        7500000],
  ['Harshvardhan Joshi', 'India',        25, 'Batter',       'Batters',        7500000],
  ['Ryan Prescott',      'Australia',    27, 'Batter',       'Batters',       10000000],
  ['Toby Whitaker',      'England',      26, 'Batter',       'Batters',        7500000],
  ['Nikhil Banerjee',    'India',        22, 'Batter',       'Batters',        5000000],
  ['Aditya Verma',       'India',        28, 'Batter',       'Batters',        5000000],
  ['Kabelo Dlamini',     'South Africa', 25, 'Batter',       'Batters',        7500000],
  ['Yuvraj Shetty',      'India',        21, 'Batter',       'Batters',        3000000],

  // All-rounders (10)
  ['Kunal Rathore',      'India',        27, 'All-rounder',  'All-rounders',  10000000],
  ['Tejas Bhatia',       'India',        25, 'All-rounder',  'All-rounders',   7500000],
  ['Samarth Iyer',       'India',        24, 'All-rounder',  'All-rounders',   7500000],
  ['Owen Callahan',      'Australia',    29, 'All-rounder',  'All-rounders',  10000000],
  ['Marcus Reid',        'West Indies',  28, 'All-rounder',  'All-rounders',  10000000],
  ['Kabir Sengupta',     'India',        26, 'All-rounder',  'All-rounders',   5000000],
  ['Anirudh Pillai',     'India',        29, 'All-rounder',  'All-rounders',   5000000],
  ['Finley Brooks',      'New Zealand',  27, 'All-rounder',  'All-rounders',   7500000],
  ['Ritik Chauhan',      'India',        23, 'All-rounder',  'All-rounders',   3000000],
  ['Dario Ferreira',     'West Indies',  26, 'All-rounder',  'All-rounders',   5000000],

  // Wicketkeepers (10)
  ['Manav Kapoor',       'India',        26, 'Wicketkeeper', 'Wicketkeepers', 10000000],
  ['Varun Krishnan',     'India',        24, 'Wicketkeeper', 'Wicketkeepers',  7500000],
  ['Oliver Finch',       'England',      28, 'Wicketkeeper', 'Wicketkeepers', 10000000],
  ['Sujay Gokhale',      'India',        25, 'Wicketkeeper', 'Wicketkeepers',  5000000],
  ['Nathaniel Cole',     'South Africa', 27, 'Wicketkeeper', 'Wicketkeepers',  7500000],
  ['Dhruv Tiwari',       'India',        22, 'Wicketkeeper', 'Wicketkeepers',  3000000],
  ['Aryan Saxena',       'India',        29, 'Wicketkeeper', 'Wicketkeepers',  5000000],
  ['Lachlan Kerr',       'Australia',    26, 'Wicketkeeper', 'Wicketkeepers',  7500000],
  ['Tarun Subramanian',  'India',        23, 'Wicketkeeper', 'Wicketkeepers',  3000000],
  ['Devon Clarke',       'West Indies',  25, 'Wicketkeeper', 'Wicketkeepers',  5000000],

  // Fast Bowlers (10)
  ['Arnav Thakur',       'India',        25, 'Bowler',       'Fast Bowlers',  10000000],
  ['Sandeep Biswas',     'India',        27, 'Bowler',       'Fast Bowlers',   7500000],
  ['Connor McBride',     'Australia',    26, 'Bowler',       'Fast Bowlers',  10000000],
  ['Raghavendra Singh',  'India',        24, 'Bowler',       'Fast Bowlers',   7500000],
  ['Pieter Botha',       'South Africa', 28, 'Bowler',       'Fast Bowlers',  10000000],
  ['Gaurav Pathak',      'India',        23, 'Bowler',       'Fast Bowlers',   5000000],
  ['Callum Fraser',      'New Zealand',  27, 'Bowler',       'Fast Bowlers',   7500000],
  ['Harish Gowda',       'India',        26, 'Bowler',       'Fast Bowlers',   5000000],
  ['Nitesh Rawat',       'India',        22, 'Bowler',       'Fast Bowlers',   3000000],
  ['Jalen Thomas',       'West Indies',  24, 'Bowler',       'Fast Bowlers',   5000000],

  // Spin Bowlers (10)
  ['Rishab Venkat',      'India',        26, 'Bowler',       'Spin Bowlers',  10000000],
  ['Chetan Murthy',      'India',        28, 'Bowler',       'Spin Bowlers',   7500000],
  ['Farhan Siddiqui',    'Afghanistan',  22, 'Bowler',       'Spin Bowlers',  10000000],
  ['Tanmay Srivastava',  'India',        24, 'Bowler',       'Spin Bowlers',   5000000],
  ['Akshay Mishra',      'India',        25, 'Bowler',       'Spin Bowlers',   5000000],
  ['Kiran Rajendran',    'Sri Lanka',    23, 'Bowler',       'Spin Bowlers',   7500000],
  ['Pankaj Tripathi',    'India',        27, 'Bowler',       'Spin Bowlers',   5000000],
  ['Soren Abbott',       'Australia',    29, 'Bowler',       'Spin Bowlers',   7500000],
  ['Lakshay Bansal',     'India',        21, 'Bowler',       'Spin Bowlers',   3000000],
  ['Rohan Fernando',     'Sri Lanka',    24, 'Bowler',       'Spin Bowlers',   5000000],
];

const players = rawPlayers.map(([name, country, age, role, category, basePrice], idx) => ({
  playerId: `plr_${String(idx + 1).padStart(3, '0')}`,
  name,
  country,
  nationality: country,
  age,
  role,
  category,
  basePrice,
  isOverseas: country.toLowerCase() !== 'india',
  photoUrl: AVATARS[role] || './assets/avatars/default.svg',
  status: 'AVAILABLE',
}));

const outPath = path.resolve(__dirname, '..', 'public', 'data', 'players.json');
fs.writeFileSync(outPath, JSON.stringify(players, null, 2), 'utf8');
console.log(`Generated ${players.length} fictional dummy players across 6 categories -> ${outPath}`);
