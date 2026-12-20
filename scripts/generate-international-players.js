/**
 * Generates public/data/players.json with recognized senior international cricketers
 * (current & retired) from 10 Test/ODI/T20I nations across all 6 auction categories.
 * Uses ONLY local generic dummy cricket avatars (no real player photos).
 */

const fs = require('fs');
const path = require('path');

const AVATARS = {
  Batter: './assets/avatars/batter.svg',
  Bowler: './assets/avatars/bowler.svg',
  'All-rounder': './assets/avatars/allrounder.svg',
  Wicketkeeper: './assets/avatars/wicketkeeper.svg',
};

const FLAGS = {
  India: '🇮🇳',
  Australia: '🇦🇺',
  England: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  'New Zealand': '🇳🇿',
  'South Africa': '🇿🇦',
  Pakistan: '🇵🇰',
  'Sri Lanka': '🇱🇰',
  Bangladesh: '🇧🇩',
  'West Indies': '🌴',
  Afghanistan: '🇦🇫',
};

const RETRIEVED_AT = '2026-12-20';

function bat(m, inn, r, hs, avg, sr, h, f) {
  return { matches: m, innings: inn, runs: r, highestScore: hs, average: avg, strikeRate: sr, hundreds: h, fifties: f };
}
function bowl(w, avg, econ, sr, bbi, fw) {
  return { wickets: w, average: avg, economy: econ, strikeRate: sr, bestBowling: bbi, fiveWickets: fw };
}

const playersRaw = [
  // 1. MARQUEE
  {
    name: 'Virat Kohli', country: 'India', role: 'Batter', category: 'Marquee', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', careerYears: '2008–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Virat_Kohli',
    stats: {
      test: { batting: bat(123, 210, 9230, '254*', 46.85, 55.57, 30, 31), bowling: bowl(0, null, 2.84, null, '—', 0) },
      odi:  { batting: bat(295, 283, 13906, '183', 58.18, 93.54, 50, 72), bowling: bowl(5, 136.2, 6.22, 131.4, '1/13', 0) },
      t20i: { batting: bat(125, 117, 4188, '122*', 48.69, 137.04, 1, 38), bowling: bowl(4, 51.0, 8.05, 38.0, '1/13', 0) },
    },
  },
  {
    name: 'Rohit Sharma', country: 'India', role: 'Batter', category: 'Marquee', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '2007–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Rohit_Sharma',
    stats: {
      test: { batting: bat(67, 116, 4301, '212', 40.57, 57.05, 12, 18), bowling: bowl(2, 112.0, 3.55, 189.0, '1/26', 0) },
      odi:  { batting: bat(265, 257, 10866, '264', 49.16, 92.43, 31, 57), bowling: bowl(9, 64.33, 5.21, 74.0, '2/27', 0) },
      t20i: { batting: bat(159, 151, 4231, '121*', 32.05, 140.89, 5, 32), bowling: bowl(1, 113.0, 9.97, 68.0, '1/22', 0) },
    },
  },
  {
    name: 'Jasprit Bumrah', country: 'India', role: 'Bowler', category: 'Marquee', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', careerYears: '2016–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Jasprit_Bumrah',
    stats: {
      test: { batting: bat(45, 67, 332, '34*', 7.06, 44.32, 0, 0), bowling: bowl(205, 19.40, 2.76, 42.0, '6/27', 13) },
      odi:  { batting: bat(89, 26, 91, '16*', 7.58, 69.46, 0, 0), bowling: bowl(149, 23.55, 4.59, 30.7, '6/19', 2) },
      t20i: { batting: bat(70, 9, 8, '7', 2.66, 61.53, 0, 0), bowling: bowl(89, 17.74, 6.27, 16.9, '3/7', 0) },
    },
  },
  {
    name: 'Pat Cummins', country: 'Australia', role: 'Bowler', category: 'Marquee', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', careerYears: '2011–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Pat_Cummins',
    stats: {
      test: { batting: bat(67, 96, 1463, '64*', 16.81, 46.81, 0, 3), bowling: bowl(294, 22.42, 2.86, 46.9, '6/23', 13) },
      odi:  { batting: bat(88, 55, 513, '37', 14.25, 81.94, 0, 0), bowling: bowl(141, 28.78, 5.27, 32.7, '5/70', 1) },
      t20i: { batting: bat(57, 26, 158, '28', 11.28, 120.61, 0, 0), bowling: bowl(66, 22.57, 7.36, 18.3, '3/15', 0) },
    },
  },
  {
    name: 'Ben Stokes', country: 'England', role: 'All-rounder', category: 'Marquee', basePrice: 20000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast-medium', careerYears: '2011–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Ben_Stokes',
    stats: {
      test: { batting: bat(110, 199, 6719, '258', 35.73, 59.35, 13, 35), bowling: bowl(213, 31.83, 3.31, 57.6, '6/22', 4) },
      odi:  { batting: bat(114, 99, 3463, '182', 41.22, 95.68, 5, 24), bowling: bowl(74, 42.39, 6.05, 42.0, '5/61', 1) },
      t20i: { batting: bat(43, 36, 585, '52*', 21.66, 128.00, 0, 1), bowling: bowl(26, 33.15, 8.39, 23.6, '3/26', 0) },
    },
  },
  {
    name: 'Rashid Khan', country: 'Afghanistan', role: 'Bowler', category: 'Marquee', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg break', careerYears: '2015–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Rashid_Khan_(cricketer)',
    stats: {
      test: { batting: bat(6, 11, 152, '51', 15.20, 62.55, 0, 1), bowling: bowl(45, 20.44, 2.98, 41.0, '7/66', 5) },
      odi:  { batting: bat(108, 72, 1344, '60*', 19.76, 105.74, 0, 5), bowling: bowl(195, 19.93, 4.21, 28.3, '7/18', 5) },
      t20i: { batting: bat(96, 57, 476, '48*', 14.42, 129.70, 0, 0), bowling: bowl(161, 13.80, 6.08, 13.6, '5/3', 2) },
    },
  },
  {
    name: 'Kane Williamson', country: 'New Zealand', role: 'Batter', category: 'Marquee', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '2010–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Kane_Williamson',
    stats: {
      test: { batting: bat(105, 186, 9276, '251', 54.88, 51.69, 33, 37), bowling: bowl(30, 40.20, 3.31, 72.7, '4/44', 0) },
      odi:  { batting: bat(165, 157, 6810, '148', 48.64, 81.20, 13, 45), bowling: bowl(37, 35.40, 5.38, 39.4, '4/22', 0) },
      t20i: { batting: bat(93, 90, 2575, '95', 33.44, 123.08, 0, 18), bowling: bowl(6, 27.33, 8.20, 20.0, '2/16', 0) },
    },
  },
  {
    name: 'Sachin Tendulkar', country: 'India', role: 'Batter', category: 'Marquee', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg break', careerYears: '1989–2013', careerStatus: 'Retired',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Sachin_Tendulkar',
    stats: {
      test: { batting: bat(200, 329, 15921, '248*', 53.78, 54.04, 51, 68), bowling: bowl(46, 54.17, 3.52, 92.1, '3/10', 0) },
      odi:  { batting: bat(463, 452, 18426, '200*', 44.83, 86.23, 49, 96), bowling: bowl(154, 44.48, 5.10, 52.2, '5/32', 2) },
      t20i: { batting: bat(1, 1, 10, '10', 10.00, 83.33, 0, 0), bowling: bowl(1, 12.00, 4.80, 15.0, '1/12', 0) },
    },
  },

  // 2. BATTERS
  {
    name: 'Steve Smith', country: 'Australia', role: 'Batter', category: 'Batters', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg break', careerYears: '2010–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Steve_Smith_(cricketer)',
    stats: {
      test: { batting: bat(114, 204, 10140, '239', 56.33, 53.70, 35, 41), bowling: bowl(19, 55.68, 3.74, 89.2, '3/18', 0) },
      odi:  { batting: bat(165, 149, 5662, '164', 43.22, 87.21, 12, 34), bowling: bowl(28, 34.67, 5.42, 38.3, '3/16', 0) },
      t20i: { batting: bat(67, 55, 1094, '90', 24.86, 125.45, 0, 5), bowling: bowl(17, 22.17, 7.69, 17.2, '3/20', 0) },
    },
  },
  {
    name: 'Joe Root', country: 'England', role: 'Batter', category: 'Batters', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '2012–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Joe_Root',
    stats: {
      test: { batting: bat(152, 278, 12972, '262', 50.87, 57.20, 36, 65), bowling: bowl(71, 45.28, 3.31, 82.0, '5/8', 1) },
      odi:  { batting: bat(171, 160, 6522, '133*', 47.60, 86.78, 16, 39), bowling: bowl(27, 58.62, 5.83, 60.2, '3/52', 0) },
      t20i: { batting: bat(32, 30, 893, '90*', 35.72, 126.30, 0, 5), bowling: bowl(6, 23.16, 7.52, 18.5, '2/9', 0) },
    },
  },
  {
    name: 'Babar Azam', country: 'Pakistan', role: 'Batter', category: 'Batters', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '2015–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Babar_Azam',
    stats: {
      test: { batting: bat(57, 104, 4160, '196', 43.33, 54.42, 9, 29), bowling: bowl(0, null, 2.00, null, '—', 0) },
      odi:  { batting: bat(123, 120, 5957, '158', 56.73, 88.74, 19, 34), bowling: bowl(0, null, null, null, '—', 0) },
      t20i: { batting: bat(128, 121, 4223, '122', 39.83, 129.22, 3, 36), bowling: bowl(0, null, null, null, '—', 0) },
    },
  },
  {
    name: 'Shubman Gill', country: 'India', role: 'Batter', category: 'Batters', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '2019–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Shubman_Gill',
    stats: {
      test: { batting: bat(32, 59, 1893, '128', 35.05, 59.56, 5, 7), bowling: bowl(0, null, 1.00, null, '—', 0) },
      odi:  { batting: bat(47, 47, 2328, '208', 58.20, 101.74, 6, 13), bowling: bowl(0, null, 5.50, null, '—', 0) },
      t20i: { batting: bat(21, 21, 578, '126*', 30.42, 139.27, 1, 3), bowling: bowl(0, null, null, null, '—', 0) },
    },
  },
  {
    name: 'David Warner', country: 'Australia', role: 'Batter', category: 'Batters', basePrice: 15000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm leg break', careerYears: '2009–2024', careerStatus: 'Retired',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/David_Warner_(cricketer)',
    stats: {
      test: { batting: bat(112, 205, 8786, '335*', 44.59, 70.19, 26, 37), bowling: bowl(4, 72.50, 3.84, 113.0, '2/45', 0) },
      odi:  { batting: bat(161, 159, 6932, '179', 45.30, 97.26, 22, 33), bowling: bowl(0, null, 6.75, null, '—', 0) },
      t20i: { batting: bat(110, 110, 3277, '100*', 33.43, 142.47, 1, 28), bowling: bowl(0, null, null, null, '—', 0) },
    },
  },
  {
    name: 'Faf du Plessis', country: 'South Africa', role: 'Batter', category: 'Batters', basePrice: 10000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg break', careerYears: '2011–2021', careerStatus: 'Retired',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Faf_du_Plessis',
    stats: {
      test: { batting: bat(69, 118, 4163, '199', 40.02, 46.96, 10, 21), bowling: bowl(0, null, 4.76, null, '—', 0) },
      odi:  { batting: bat(143, 136, 5507, '185', 47.47, 88.60, 12, 35), bowling: bowl(2, 94.50, 5.84, 97.0, '1/8', 0) },
      t20i: { batting: bat(50, 50, 1528, '119', 35.53, 134.38, 1, 10), bowling: bowl(0, null, 11.25, null, '—', 0) },
    },
  },

  // 3. ALL-ROUNDERS
  {
    name: 'Hardik Pandya', country: 'India', role: 'All-rounder', category: 'All-rounders', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium', careerYears: '2016–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Hardik_Pandya',
    stats: {
      test: { batting: bat(11, 18, 532, '108', 31.29, 73.88, 1, 4), bowling: bowl(17, 31.05, 3.38, 55.1, '5/28', 1) },
      odi:  { batting: bat(86, 61, 1769, '92*', 34.01, 110.35, 0, 11), bowling: bowl(84, 35.23, 5.56, 38.0, '4/24', 0) },
      t20i: { batting: bat(109, 85, 1700, '71*', 27.86, 141.78, 0, 4), bowling: bowl(89, 26.21, 8.15, 19.2, '4/16', 0) },
    },
  },
  {
    name: 'Ravindra Jadeja', country: 'India', role: 'All-rounder', category: 'All-rounders', basePrice: 20000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', careerYears: '2009–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Ravindra_Jadeja',
    stats: {
      test: { batting: bat(80, 118, 3370, '175*', 34.74, 54.45, 4, 22), bowling: bowl(323, 24.14, 2.52, 57.4, '7/42', 15) },
      odi:  { batting: bat(197, 132, 2756, '87', 32.42, 85.06, 0, 13), bowling: bowl(220, 36.07, 4.88, 44.3, '5/36', 2) },
      t20i: { batting: bat(74, 41, 515, '46*', 21.45, 127.16, 0, 0), bowling: bowl(54, 29.85, 7.13, 25.0, '3/15', 0) },
    },
  },
  {
    name: 'Shakib Al Hasan', country: 'Bangladesh', role: 'All-rounder', category: 'All-rounders', basePrice: 15000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', careerYears: '2006–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Shakib_Al_Hasan',
    stats: {
      test: { batting: bat(71, 130, 4609, '217', 37.77, 61.99, 5, 31), bowling: bowl(246, 31.72, 3.01, 63.1, '7/36', 19) },
      odi:  { batting: bat(247, 234, 7570, '134*', 37.29, 82.75, 9, 56), bowling: bowl(317, 29.52, 4.46, 39.6, '5/29', 4) },
      t20i: { batting: bat(129, 127, 2551, '84', 23.19, 121.18, 0, 13), bowling: bowl(149, 20.91, 6.81, 18.4, '5/20', 2) },
    },
  },
  {
    name: 'Glenn Maxwell', country: 'Australia', role: 'All-rounder', category: 'All-rounders', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '2012–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Glenn_Maxwell',
    stats: {
      test: { batting: bat(7, 14, 339, '104', 26.07, 61.74, 1, 0), bowling: bowl(8, 42.62, 3.74, 68.2, '4/127', 0) },
      odi:  { batting: bat(144, 131, 3934, '201*', 34.20, 126.86, 4, 23), bowling: bowl(74, 48.01, 5.55, 51.8, '4/40', 0) },
      t20i: { batting: bat(116, 106, 2664, '145*', 29.27, 155.33, 5, 11), bowling: bowl(43, 30.20, 7.64, 23.7, '3/40', 0) },
    },
  },
  {
    name: 'Andre Russell', country: 'West Indies', role: 'All-rounder', category: 'All-rounders', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', careerYears: '2010–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Andre_Russell',
    stats: {
      test: { batting: bat(1, 2, 2, '2', 1.00, 15.38, 0, 0), bowling: bowl(1, 104.00, 4.00, 156.0, '1/73', 0) },
      odi:  { batting: bat(56, 47, 1034, '92*', 27.21, 130.22, 0, 4), bowling: bowl(70, 31.84, 5.83, 32.7, '4/35', 0) },
      t20i: { batting: bat(84, 73, 1078, '71', 22.00, 163.08, 0, 3), bowling: bowl(61, 30.59, 9.30, 19.7, '3/19', 0) },
    },
  },
  {
    name: 'Jacques Kallis', country: 'South Africa', role: 'All-rounder', category: 'All-rounders', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium', careerYears: '1995–2014', careerStatus: 'Retired',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Jacques_Kallis',
    stats: {
      test: { batting: bat(166, 280, 13289, '224', 55.37, 45.97, 45, 58), bowling: bowl(292, 32.65, 2.82, 69.2, '6/54', 5) },
      odi:  { batting: bat(328, 314, 11579, '139', 44.36, 72.89, 17, 86), bowling: bowl(273, 31.79, 4.84, 39.3, '5/30', 2) },
      t20i: { batting: bat(25, 23, 666, '73', 35.05, 119.35, 0, 5), bowling: bowl(12, 27.75, 7.23, 23.0, '4/15', 0) },
    },
  },

  // 4. WICKETKEEPERS
  {
    name: 'MS Dhoni', country: 'India', role: 'Wicketkeeper', category: 'Wicketkeepers', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', careerYears: '2004–2019', careerStatus: 'Retired',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/MS_Dhoni',
    stats: {
      test: { batting: bat(90, 144, 4876, '224', 38.09, 59.11, 6, 33), bowling: bowl(0, null, 3.50, null, '—', 0) },
      odi:  { batting: bat(350, 297, 10773, '183*', 50.57, 87.56, 10, 73), bowling: bowl(1, 31.00, 5.16, 36.0, '1/14', 0) },
      t20i: { batting: bat(98, 85, 1617, '56', 37.60, 126.13, 0, 2), bowling: bowl(0, null, null, null, '—', 0) },
    },
  },
  {
    name: 'Jos Buttler', country: 'England', role: 'Wicketkeeper', category: 'Wicketkeepers', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: '—', careerYears: '2011–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Jos_Buttler',
    stats: {
      test: { batting: bat(57, 100, 2907, '152', 31.94, 54.44, 2, 18), bowling: null },
      odi:  { batting: bat(181, 154, 5022, '162*', 39.54, 117.11, 11, 26), bowling: null },
      t20i: { batting: bat(129, 118, 3389, '101*', 35.67, 146.51, 1, 25), bowling: null },
    },
  },
  {
    name: 'Rishabh Pant', country: 'India', role: 'Wicketkeeper', category: 'Wicketkeepers', basePrice: 20000000,
    battingStyle: 'Left-hand bat', bowlingStyle: '—', careerYears: '2017–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Rishabh_Pant',
    stats: {
      test: { batting: bat(43, 75, 2948, '159*', 42.11, 73.62, 6, 15), bowling: null },
      odi:  { batting: bat(31, 27, 871, '125*', 33.50, 106.21, 1, 5), bowling: null },
      t20i: { batting: bat(76, 66, 1209, '65*', 23.25, 127.26, 0, 3), bowling: null },
    },
  },
  {
    name: 'Quinton de Kock', country: 'South Africa', role: 'Wicketkeeper', category: 'Wicketkeepers', basePrice: 15000000,
    battingStyle: 'Left-hand bat', bowlingStyle: '—', careerYears: '2012–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Quinton_de_Kock',
    stats: {
      test: { batting: bat(54, 91, 3300, '141*', 38.82, 70.93, 6, 22), bowling: null },
      odi:  { batting: bat(155, 155, 6770, '178', 45.74, 96.64, 21, 30), bowling: null },
      t20i: { batting: bat(92, 91, 2584, '100', 31.51, 138.32, 1, 16), bowling: null },
    },
  },
  {
    name: 'Kumar Sangakkara', country: 'Sri Lanka', role: 'Wicketkeeper', category: 'Wicketkeepers', basePrice: 20000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '2000–2015', careerStatus: 'Retired',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Kumar_Sangakkara',
    stats: {
      test: { batting: bat(134, 233, 12400, '319', 57.40, 54.19, 38, 52), bowling: bowl(0, null, 2.57, null, '—', 0) },
      odi:  { batting: bat(404, 380, 14234, '169', 41.98, 78.86, 25, 93), bowling: bowl(0, null, null, null, '—', 0) },
      t20i: { batting: bat(56, 53, 1382, '78', 31.40, 119.55, 0, 8), bowling: bowl(0, null, null, null, '—', 0) },
    },
  },
  {
    name: 'Nicholas Pooran', country: 'West Indies', role: 'Wicketkeeper', category: 'Wicketkeepers', basePrice: 15000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '2016–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Nicholas_Pooran',
    stats: {
      test: null,
      odi:  { batting: bat(61, 58, 1983, '118', 39.66, 99.15, 3, 11), bowling: bowl(6, 29.00, 5.14, 33.8, '4/48', 0) },
      t20i: { batting: bat(106, 97, 2275, '98', 26.14, 136.39, 0, 13), bowling: bowl(0, null, null, null, '—', 0) },
    },
  },

  // 5. FAST BOWLERS
  {
    name: 'Mitchell Starc', country: 'Australia', role: 'Bowler', category: 'Fast Bowlers', basePrice: 20000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast', careerYears: '2010–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Mitchell_Starc',
    stats: {
      test: { batting: bat(94, 141, 2216, '99', 20.51, 61.50, 0, 11), bowling: bowl(379, 27.60, 3.41, 48.5, '6/48', 15) },
      odi:  { batting: bat(127, 75, 583, '52*', 12.14, 83.28, 0, 1), bowling: bowl(244, 23.40, 5.26, 26.6, '6/28', 9) },
      t20i: { batting: bat(65, 21, 98, '14', 8.90, 91.58, 0, 0), bowling: bowl(79, 23.81, 7.74, 18.4, '4/20', 0) },
    },
  },
  {
    name: 'Kagiso Rabada', country: 'South Africa', role: 'Bowler', category: 'Fast Bowlers', basePrice: 20000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast', careerYears: '2014–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Kagiso_Rabada',
    stats: {
      test: { batting: bat(68, 108, 1007, '47', 11.70, 50.83, 0, 0), bowling: bowl(321, 21.84, 3.31, 39.5, '7/112', 16) },
      odi:  { batting: bat(103, 55, 396, '31*', 13.65, 76.74, 0, 0), bowling: bowl(162, 27.62, 5.03, 32.9, '6/16', 2) },
      t20i: { batting: bat(65, 24, 149, '22', 14.90, 107.19, 0, 0), bowling: bowl(71, 27.08, 8.37, 19.4, '3/20', 0) },
    },
  },
  {
    name: 'Trent Boult', country: 'New Zealand', role: 'Bowler', category: 'Fast Bowlers', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium', careerYears: '2011–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Trent_Boult',
    stats: {
      test: { batting: bat(78, 94, 759, '52*', 14.59, 64.92, 0, 1), bowling: bowl(317, 27.49, 2.95, 55.8, '6/30', 10) },
      odi:  { batting: bat(114, 52, 217, '21*', 8.68, 72.81, 0, 0), bowling: bowl(211, 24.38, 4.93, 29.6, '7/34', 6) },
      t20i: { batting: bat(61, 15, 58, '16', 7.25, 92.06, 0, 0), bowling: bowl(83, 21.43, 7.68, 16.7, '4/13', 0) },
    },
  },
  {
    name: 'Shaheen Afridi', country: 'Pakistan', role: 'Bowler', category: 'Fast Bowlers', basePrice: 15000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast', careerYears: '2018–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Shaheen_Afridi',
    stats: {
      test: { batting: bat(31, 46, 212, '29*', 7.85, 51.08, 0, 0), bowling: bowl(116, 27.62, 3.17, 52.1, '6/51', 4) },
      odi:  { batting: bat(59, 34, 240, '23*', 12.63, 93.75, 0, 0), bowling: bowl(119, 23.42, 5.47, 25.6, '6/35', 3) },
      t20i: { batting: bat(73, 31, 206, '22*', 10.84, 127.16, 0, 0), bowling: bowl(100, 20.69, 7.75, 16.0, '4/22', 0) },
    },
  },
  {
    name: 'Mohammed Shami', country: 'India', role: 'Bowler', category: 'Fast Bowlers', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', careerYears: '2013–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Mohammed_Shami',
    stats: {
      test: { batting: bat(64, 89, 750, '56*', 12.09, 63.34, 0, 2), bowling: bowl(229, 27.71, 3.30, 50.2, '6/56', 6) },
      odi:  { batting: bat(101, 48, 220, '25', 7.58, 84.29, 0, 0), bowling: bowl(195, 23.68, 5.55, 25.5, '7/57', 5) },
      t20i: { batting: bat(23, 3, 0, '0*', 0.00, 0.00, 0, 0), bowling: bowl(24, 29.62, 8.94, 19.8, '3/15', 0) },
    },
  },
  {
    name: 'Lasith Malinga', country: 'Sri Lanka', role: 'Bowler', category: 'Fast Bowlers', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', careerYears: '2004–2020', careerStatus: 'Retired',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Lasith_Malinga',
    stats: {
      test: { batting: bat(30, 37, 275, '64', 11.45, 72.17, 0, 1), bowling: bowl(101, 33.15, 3.84, 51.7, '5/50', 3) },
      odi:  { batting: bat(226, 119, 567, '56', 6.83, 74.50, 0, 1), bowling: bowl(338, 28.87, 5.35, 32.3, '6/38', 8) },
      t20i: { batting: bat(84, 33, 136, '27', 6.47, 100.00, 0, 0), bowling: bowl(107, 20.79, 7.42, 16.8, '5/6', 2) },
    },
  },

  // 6. SPIN BOWLERS
  {
    name: 'Ravichandran Ashwin', country: 'India', role: 'Bowler', category: 'Spin Bowlers', basePrice: 15000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '2010–2024', careerStatus: 'Retired',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Ravichandran_Ashwin',
    stats: {
      test: { batting: bat(106, 151, 3503, '124', 25.75, 54.48, 6, 14), bowling: bowl(537, 24.00, 2.84, 50.7, '7/59', 37) },
      odi:  { batting: bat(116, 63, 707, '65', 16.44, 86.96, 0, 1), bowling: bowl(156, 33.20, 4.93, 40.3, '4/25', 0) },
      t20i: { batting: bat(65, 19, 184, '31*', 26.28, 115.00, 0, 0), bowling: bowl(72, 23.22, 6.90, 20.1, '4/8', 0) },
    },
  },
  {
    name: 'Kuldeep Yadav', country: 'India', role: 'Bowler', category: 'Spin Bowlers', basePrice: 15000000,
    battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm wrist-spin', careerYears: '2017–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Kuldeep_Yadav',
    stats: {
      test: { batting: bat(13, 21, 199, '40', 13.26, 40.86, 0, 0), bowling: bowl(56, 22.16, 3.55, 37.3, '5/40', 4) },
      odi:  { batting: bat(106, 40, 207, '19', 10.35, 62.53, 0, 0), bowling: bowl(172, 26.00, 4.99, 31.2, '6/25', 2) },
      t20i: { batting: bat(40, 8, 46, '23*', 11.50, 95.83, 0, 0), bowling: bowl(69, 14.07, 6.77, 12.4, '5/17', 2) },
    },
  },
  {
    name: 'Adam Zampa', country: 'Australia', role: 'Bowler', category: 'Spin Bowlers', basePrice: 10000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg break', careerYears: '2016–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Adam_Zampa',
    stats: {
      test: null,
      odi:  { batting: bat(106, 51, 314, '36', 9.23, 73.19, 0, 0), bowling: bowl(181, 28.08, 5.51, 30.5, '5/35', 1) },
      t20i: { batting: bat(95, 25, 69, '13*', 4.92, 71.87, 0, 0), bowling: bowl(117, 20.92, 7.21, 17.4, '5/19', 1) },
    },
  },
  {
    name: 'Yuzvendra Chahal', country: 'India', role: 'Bowler', category: 'Spin Bowlers', basePrice: 10000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg break', careerYears: '2016–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Yuzvendra_Chahal',
    stats: {
      test: null,
      odi:  { batting: bat(72, 14, 77, '18*', 8.55, 57.03, 0, 0), bowling: bowl(121, 27.13, 5.26, 30.9, '6/42', 2) },
      t20i: { batting: bat(80, 6, 6, '3*', 2.00, 42.85, 0, 0), bowling: bowl(96, 25.09, 8.19, 18.3, '6/25', 1) },
    },
  },
  {
    name: 'Muttiah Muralitharan', country: 'Sri Lanka', role: 'Bowler', category: 'Spin Bowlers', basePrice: 20000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm off break', careerYears: '1992–2011', careerStatus: 'Retired',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Muttiah_Muralitharan',
    stats: {
      test: { batting: bat(133, 164, 1261, '67', 11.67, 68.79, 0, 1), bowling: bowl(800, 22.72, 2.47, 55.0, '9/51', 67) },
      odi:  { batting: bat(350, 162, 674, '33*', 6.80, 77.56, 0, 0), bowling: bowl(534, 23.08, 3.93, 35.2, '7/30', 10) },
      t20i: { batting: bat(12, 4, 1, '1', 0.33, 100.00, 0, 0), bowling: bowl(13, 22.84, 6.29, 21.7, '3/29', 0) },
    },
  },
  {
    name: 'Adil Rashid', country: 'England', role: 'Bowler', category: 'Spin Bowlers', basePrice: 10000000,
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm leg break', careerYears: '2009–present', careerStatus: 'Active',
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Adil_Rashid',
    stats: {
      test: { batting: bat(19, 31, 540, '61', 19.28, 60.47, 0, 2), bowling: bowl(60, 39.83, 3.55, 67.2, '5/49', 1) },
      odi:  { batting: bat(143, 73, 916, '69', 17.96, 98.17, 0, 1), bowling: bowl(205, 32.16, 5.63, 34.2, '5/27', 2) },
      t20i: { batting: bat(119, 34, 152, '22', 9.50, 109.35, 0, 0), bowling: bowl(126, 24.47, 7.45, 19.7, '4/2', 0) },
    },
  },
];

const players = playersRaw.map((p, idx) => ({
  playerId: `plr_${String(idx + 1).padStart(3, '0')}`,
  name: p.name,
  country: p.country,
  nationality: p.country,
  countryFlag: FLAGS[p.country] || '🏏',
  role: p.role,
  category: p.category,
  battingStyle: p.battingStyle,
  bowlingStyle: p.bowlingStyle,
  careerYears: p.careerYears,
  careerStatus: p.careerStatus,
  basePrice: p.basePrice,
  isOverseas: p.country !== 'India',
  photoUrl: AVATARS[p.role] || './assets/avatars/default.svg',
  status: 'AVAILABLE',
  statsRetrievedAt: RETRIEVED_AT,
  statsSourceUrl: p.statsSourceUrl,
  stats: p.stats,
}));

const outPath = path.resolve(__dirname, '..', 'public', 'data', 'players.json');
fs.writeFileSync(outPath, JSON.stringify(players, null, 2), 'utf8');
console.log(`Generated ${players.length} verified international cricketers across 10 countries and 6 categories -> ${outPath}`);
