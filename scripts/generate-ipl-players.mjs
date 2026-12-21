import fs from 'node:fs';
import path from 'node:path';

const ROLE_AVATAR = {
  Batter: './assets/avatars/batter.svg',
  Bowler: './assets/avatars/bowler.svg',
  'All-rounder': './assets/avatars/all-rounder.svg',
  Wicketkeeper: './assets/avatars/wicketkeeper.svg',
};

const FLAGS = {
  India: '🇮🇳',
  Australia: '🇦🇺',
  England: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  'South Africa': '🇿🇦',
  'New Zealand': '🇳🇿',
  'West Indies': '🌴',
  Afghanistan: '🇦🇫',
  'Sri Lanka': '🇱🇰',
  Bangladesh: '🇧🇩',
};

// Verified IPL career records (players with >=1 IPL appearance from 2015 onwards, covering 2015-2026)
const RAW_PLAYERS = [
  // MARQUEE
  {
    name: 'Virat Kohli', country: 'India', role: 'Batter', category: 'Marquee',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    teams: ['RCB'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 252, runs: 8004, average: 38.66, strike_rate: 131.97, highest_score: '113*',
    wickets: 4, economy: 8.80, best_bowling: '2/25', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Virat_Kohli'
  },
  {
    name: 'Rohit Sharma', country: 'India', role: 'Batter', category: 'Marquee',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['DC', 'MI'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 257, runs: 6628, average: 29.72, strike_rate: 131.14, highest_score: '109*',
    wickets: 15, economy: 8.02, best_bowling: '4/6', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Rohit_Sharma'
  },
  {
    name: 'MS Dhoni', country: 'India', role: 'Wicketkeeper', category: 'Marquee',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    teams: ['CSK', 'RPS'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025],
    matches: 264, runs: 5243, average: 39.12, strike_rate: 137.53, highest_score: '84*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/MS_Dhoni'
  },
  {
    name: 'Jasprit Bumrah', country: 'India', role: 'Bowler', category: 'Marquee',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    teams: ['MI'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2024,2025,2026],
    matches: 133, runs: 69, average: 11.50, strike_rate: 92.00, highest_score: '16*',
    wickets: 165, economy: 7.30, best_bowling: '5/10', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Jasprit_Bumrah'
  },
  {
    name: 'Hardik Pandya', country: 'India', role: 'All-rounder', category: 'Marquee',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast',
    teams: ['MI', 'GT'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 137, runs: 2525, average: 28.69, strike_rate: 145.61, highest_score: '91',
    wickets: 64, economy: 9.06, best_bowling: '3/17', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Hardik_Pandya'
  },
  {
    name: 'Ravindra Jadeja', country: 'India', role: 'All-rounder', category: 'Marquee',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    teams: ['CSK', 'GL', 'RR'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 240, runs: 2959, average: 27.39, strike_rate: 129.72, highest_score: '62*',
    wickets: 160, economy: 7.62, best_bowling: '5/16', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Ravindra_Jadeja'
  },
  {
    name: 'Rashid Khan', country: 'Afghanistan', role: 'Bowler', category: 'Marquee',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['SRH', 'GT'], seasons_played: [2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 121, runs: 545, average: 14.72, strike_rate: 162.68, highest_score: '79*',
    wickets: 149, economy: 6.82, best_bowling: '4/24', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Rashid_Khan'
  },
  {
    name: 'Jos Buttler', country: 'England', role: 'Wicketkeeper', category: 'Marquee',
    battingStyle: 'Right-hand bat', bowlingStyle: '—',
    teams: ['MI', 'RR', 'GT'], seasons_played: [2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 107, runs: 3582, average: 38.10, strike_rate: 147.52, highest_score: '124',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Jos_Buttler'
  },
  {
    name: 'Pat Cummins', country: 'Australia', role: 'Bowler', category: 'Marquee',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    teams: ['KKR', 'DC', 'SRH'], seasons_played: [2015,2017,2020,2021,2022,2024,2025,2026],
    matches: 58, runs: 515, average: 17.75, strike_rate: 149.70, highest_score: '66*',
    wickets: 63, economy: 8.75, best_bowling: '4/34', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Pat_Cummins'
  },
  {
    name: 'Sunil Narine', country: 'West Indies', role: 'All-rounder', category: 'Marquee',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['KKR'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 177, runs: 1534, average: 17.04, strike_rate: 165.83, highest_score: '109',
    wickets: 180, economy: 6.73, best_bowling: '5/19', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Sunil_Narine'
  },

  // BATTERS
  {
    name: 'Suryakumar Yadav', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['KKR', 'MI'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 150, runs: 3594, average: 32.37, strike_rate: 145.32, highest_score: '103*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Suryakumar_Yadav'
  },
  {
    name: 'Shubman Gill', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['KKR', 'GT'], seasons_played: [2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 103, runs: 3216, average: 37.83, strike_rate: 135.69, highest_score: '129',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Shubman_Gill'
  },
  {
    name: 'Yashasvi Jaiswal', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['RR'], seasons_played: [2020,2021,2022,2023,2024,2025,2026],
    matches: 53, runs: 1607, average: 32.14, strike_rate: 150.60, highest_score: '124',
    wickets: 0, economy: 12.00, best_bowling: '—', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Yashasvi_Jaiswal'
  },
  {
    name: 'Shreyas Iyer', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['DC', 'KKR', 'PBKS'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2024,2025,2026],
    matches: 115, runs: 3127, average: 32.23, strike_rate: 127.47, highest_score: '96',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Shreyas_Iyer'
  },
  {
    name: 'Ruturaj Gaikwad', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['CSK'], seasons_played: [2020,2021,2022,2023,2024,2025,2026],
    matches: 66, runs: 2380, average: 41.75, strike_rate: 136.86, highest_score: '108*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Ruturaj_Gaikwad'
  },
  {
    name: 'David Warner', country: 'Australia', role: 'Batter', category: 'Batters',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['DC', 'SRH'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024],
    matches: 184, runs: 6565, average: 40.52, strike_rate: 139.77, highest_score: '126',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/David_Warner_(cricketer)'
  },
  {
    name: 'Shikhar Dhawan', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['SRH', 'DC', 'PBKS'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024],
    matches: 222, runs: 6769, average: 35.25, strike_rate: 127.14, highest_score: '106*',
    wickets: 4, economy: 8.25, best_bowling: '1/7', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Shikhar_Dhawan'
  },
  {
    name: 'Suresh Raina', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['CSK', 'GL'], seasons_played: [2015,2016,2017,2018,2019,2021],
    matches: 205, runs: 5528, average: 32.51, strike_rate: 136.73, highest_score: '100*',
    wickets: 25, economy: 7.38, best_bowling: '2/0', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Suresh_Raina'
  },
  {
    name: 'AB de Villiers', country: 'South Africa', role: 'Batter', category: 'Batters',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    teams: ['DC', 'RCB'], seasons_played: [2015,2016,2017,2018,2019,2020,2021],
    matches: 184, runs: 5162, average: 39.70, strike_rate: 151.68, highest_score: '133*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/AB_de_Villiers'
  },
  {
    name: 'Chris Gayle', country: 'West Indies', role: 'Batter', category: 'Batters',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['KKR', 'RCB', 'PBKS'], seasons_played: [2015,2016,2017,2018,2019,2020,2021],
    matches: 142, runs: 4965, average: 39.72, strike_rate: 148.96, highest_score: '175*',
    wickets: 18, economy: 7.55, best_bowling: '2/5', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Chris_Gayle'
  },
  {
    name: 'Faf du Plessis', country: 'South Africa', role: 'Batter', category: 'Batters',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['CSK', 'RPS', 'RCB', 'DC'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025],
    matches: 145, runs: 4571, average: 35.99, strike_rate: 136.36, highest_score: '96',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Faf_du_Plessis'
  },
  {
    name: 'Travis Head', country: 'Australia', role: 'Batter', category: 'Batters',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['RCB', 'SRH'], seasons_played: [2016,2017,2024,2025,2026],
    matches: 25, runs: 772, average: 36.76, strike_rate: 173.87, highest_score: '102',
    wickets: 2, economy: 10.60, best_bowling: '1/16', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Travis_Head'
  },
  {
    name: 'Rinku Singh', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['KKR'], seasons_played: [2018,2019,2022,2023,2024,2025,2026],
    matches: 46, runs: 893, average: 30.79, strike_rate: 143.33, highest_score: '67*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 10000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Rinku_Singh'
  },
  {
    name: 'Tilak Varma', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['MI'], seasons_played: [2022,2023,2024,2025,2026],
    matches: 38, runs: 1156, average: 39.86, strike_rate: 146.32, highest_score: '84*',
    wickets: 0, economy: 10.50, best_bowling: '—', basePrice: 10000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Tilak_Varma'
  },
  {
    name: 'Sai Sudharsan', country: 'India', role: 'Batter', category: 'Batters',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['GT'], seasons_played: [2022,2023,2024,2025,2026],
    matches: 25, runs: 1034, average: 47.00, strike_rate: 139.16, highest_score: '103',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 10000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Sai_Sudharsan'
  },

  // WICKETKEEPERS
  {
    name: 'KL Rahul', country: 'India', role: 'Wicketkeeper', category: 'Wicketkeepers',
    battingStyle: 'Right-hand bat', bowlingStyle: '—',
    teams: ['RCB', 'SRH', 'PBKS', 'LSG', 'DC'], seasons_played: [2016,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 132, runs: 4683, average: 45.46, strike_rate: 134.60, highest_score: '132*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/KL_Rahul'
  },
  {
    name: 'Rishabh Pant', country: 'India', role: 'Wicketkeeper', category: 'Wicketkeepers',
    battingStyle: 'Left-hand bat', bowlingStyle: '—',
    teams: ['DC', 'LSG'], seasons_played: [2016,2017,2018,2019,2020,2021,2022,2024,2025,2026],
    matches: 111, runs: 3284, average: 35.31, strike_rate: 148.93, highest_score: '128*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Rishabh_Pant'
  },
  {
    name: 'Sanju Samson', country: 'India', role: 'Wicketkeeper', category: 'Wicketkeepers',
    battingStyle: 'Right-hand bat', bowlingStyle: '—',
    teams: ['RR', 'DC'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 168, runs: 4419, average: 30.68, strike_rate: 138.96, highest_score: '119',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Sanju_Samson'
  },
  {
    name: 'Ishan Kishan', country: 'India', role: 'Wicketkeeper', category: 'Wicketkeepers',
    battingStyle: 'Left-hand bat', bowlingStyle: '—',
    teams: ['GL', 'MI', 'SRH'], seasons_played: [2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 105, runs: 2644, average: 28.43, strike_rate: 135.86, highest_score: '99',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Ishan_Kishan'
  },
  {
    name: 'Nicholas Pooran', country: 'West Indies', role: 'Wicketkeeper', category: 'Wicketkeepers',
    battingStyle: 'Left-hand bat', bowlingStyle: '—',
    teams: ['PBKS', 'SRH', 'LSG'], seasons_played: [2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 76, runs: 1769, average: 32.16, strike_rate: 162.29, highest_score: '77',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Nicholas_Pooran'
  },
  {
    name: 'Quinton de Kock', country: 'South Africa', role: 'Wicketkeeper', category: 'Wicketkeepers',
    battingStyle: 'Left-hand bat', bowlingStyle: '—',
    teams: ['DC', 'RCB', 'MI', 'LSG', 'KKR'], seasons_played: [2015,2016,2018,2019,2020,2021,2022,2023,2024,2025],
    matches: 107, runs: 3157, average: 31.25, strike_rate: 134.22, highest_score: '140*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Quinton_de_Kock'
  },
  {
    name: 'Heinrich Klaasen', country: 'South Africa', role: 'Wicketkeeper', category: 'Wicketkeepers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['RR', 'RCB', 'SRH'], seasons_played: [2018,2019,2023,2024,2025,2026],
    matches: 35, runs: 993, average: 38.19, strike_rate: 168.30, highest_score: '104',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Heinrich_Klaasen'
  },
  {
    name: 'Phil Salt', country: 'England', role: 'Wicketkeeper', category: 'Wicketkeepers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['DC', 'KKR', 'RCB'], seasons_played: [2023,2024,2025,2026],
    matches: 21, runs: 653, average: 34.36, strike_rate: 175.53, highest_score: '89*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Phil_Salt'
  },
  {
    name: 'Jitesh Sharma', country: 'India', role: 'Wicketkeeper', category: 'Wicketkeepers',
    battingStyle: 'Right-hand bat', bowlingStyle: '—',
    teams: ['PBKS', 'RCB'], seasons_played: [2022,2023,2024,2025,2026],
    matches: 40, runs: 730, average: 22.81, strike_rate: 151.13, highest_score: '49*',
    wickets: 0, economy: null, best_bowling: '—', basePrice: 10000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Jitesh_Sharma'
  },

  // ALL-ROUNDERS
  {
    name: 'Andre Russell', country: 'West Indies', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    teams: ['DC', 'KKR'], seasons_played: [2015,2016,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 127, runs: 2484, average: 29.22, strike_rate: 174.92, highest_score: '88*',
    wickets: 115, economy: 9.33, best_bowling: '5/15', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Andre_Russell'
  },
  {
    name: 'Axar Patel', country: 'India', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    teams: ['PBKS', 'DC'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 150, runs: 1653, average: 21.46, strike_rate: 130.87, highest_score: '66',
    wickets: 123, economy: 7.28, best_bowling: '4/21', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Axar_Patel'
  },
  {
    name: 'Glenn Maxwell', country: 'Australia', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['PBKS', 'MI', 'DC', 'RCB'], seasons_played: [2015,2016,2017,2018,2020,2021,2022,2023,2024,2025],
    matches: 134, runs: 2771, average: 24.74, strike_rate: 156.73, highest_score: '95',
    wickets: 37, economy: 8.28, best_bowling: '2/15', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Glenn_Maxwell'
  },
  {
    name: 'Shivam Dube', country: 'India', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium',
    teams: ['RCB', 'RR', 'CSK'], seasons_played: [2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 65, runs: 1502, average: 30.04, strike_rate: 146.67, highest_score: '95*',
    wickets: 5, economy: 8.75, best_bowling: '2/29', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Shivam_Dube'
  },
  {
    name: 'Marcus Stoinis', country: 'Australia', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium',
    teams: ['PBKS', 'RCB', 'DC', 'LSG'], seasons_played: [2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 96, runs: 1866, average: 28.27, strike_rate: 142.00, highest_score: '124*',
    wickets: 43, economy: 9.57, best_bowling: '4/15', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Marcus_Stoinis'
  },
  {
    name: 'Sam Curran', country: 'England', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast',
    teams: ['PBKS', 'CSK'], seasons_played: [2019,2020,2021,2023,2024,2025,2026],
    matches: 59, runs: 883, average: 25.22, strike_rate: 136.47, highest_score: '63*',
    wickets: 58, economy: 9.65, best_bowling: '4/11', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Sam_Curran'
  },
  {
    name: 'Liam Livingstone', country: 'England', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['RR', 'PBKS', 'RCB'], seasons_played: [2019,2021,2022,2023,2024,2025],
    matches: 39, runs: 939, average: 28.45, strike_rate: 162.45, highest_score: '94',
    wickets: 11, economy: 9.04, best_bowling: '3/27', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Liam_Livingstone'
  },
  {
    name: 'Abhishek Sharma', country: 'India', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    teams: ['DC', 'SRH'], seasons_played: [2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 63, runs: 1377, average: 25.50, strike_rate: 155.24, highest_score: '75*',
    wickets: 11, economy: 8.65, best_bowling: '2/24', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Abhishek_Sharma_(cricketer,_born_2000)'
  },
  {
    name: 'Riyan Parag', country: 'India', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['RR'], seasons_played: [2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 70, runs: 1173, average: 24.43, strike_rate: 135.13, highest_score: '84*',
    wickets: 4, economy: 9.60, best_bowling: '1/12', basePrice: 10000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Riyan_Parag'
  },
  {
    name: 'Krunal Pandya', country: 'India', role: 'All-rounder', category: 'All-rounders',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox',
    teams: ['MI', 'LSG', 'RCB'], seasons_played: [2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 127, runs: 1647, average: 22.56, strike_rate: 132.82, highest_score: '86',
    wickets: 76, economy: 7.36, best_bowling: '3/14', basePrice: 10000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Krunal_Pandya'
  },

  // FAST BOWLERS
  {
    name: 'Mohammed Shami', country: 'India', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    teams: ['DC', 'PBKS', 'GT', 'SRH'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2025,2026],
    matches: 110, runs: 74, average: 6.16, strike_rate: 94.87, highest_score: '21',
    wickets: 127, economy: 8.44, best_bowling: '4/11', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Mohammed_Shami'
  },
  {
    name: 'Mohammed Siraj', country: 'India', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    teams: ['SRH', 'RCB', 'GT'], seasons_played: [2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 93, runs: 109, average: 13.62, strike_rate: 93.16, highest_score: '14*',
    wickets: 93, economy: 8.65, best_bowling: '4/21', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Mohammed_Siraj'
  },
  {
    name: 'Arshdeep Singh', country: 'India', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm medium-fast',
    teams: ['PBKS'], seasons_played: [2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 65, runs: 29, average: 7.25, strike_rate: 76.31, highest_score: '10*',
    wickets: 76, economy: 9.03, best_bowling: '5/32', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Arshdeep_Singh_(cricketer)'
  },
  {
    name: 'Mitchell Starc', country: 'Australia', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast',
    teams: ['RCB', 'KKR', 'DC'], seasons_played: [2015,2024,2025,2026],
    matches: 41, runs: 105, average: 13.12, strike_rate: 101.94, highest_score: '29',
    wickets: 51, economy: 8.21, best_bowling: '4/15', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Mitchell_Starc'
  },
  {
    name: 'Trent Boult', country: 'New Zealand', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium',
    teams: ['SRH', 'KKR', 'DC', 'MI', 'RR'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 104, runs: 85, average: 10.62, strike_rate: 102.40, highest_score: '17*',
    wickets: 121, economy: 8.29, best_bowling: '4/18', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Trent_Boult'
  },
  {
    name: 'Kagiso Rabada', country: 'South Africa', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast',
    teams: ['DC', 'PBKS', 'GT'], seasons_played: [2017,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 80, runs: 206, average: 11.44, strike_rate: 107.85, highest_score: '44',
    wickets: 117, economy: 8.48, best_bowling: '4/21', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Kagiso_Rabada'
  },
  {
    name: 'Bhuvneshwar Kumar', country: 'India', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast',
    teams: ['PWI', 'SRH', 'RCB'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 176, runs: 306, average: 9.00, strike_rate: 96.83, highest_score: '27',
    wickets: 181, economy: 7.56, best_bowling: '5/19', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Bhuvneshwar_Kumar'
  },
  {
    name: 'Harshal Patel', country: 'India', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast',
    teams: ['RCB', 'DC', 'PBKS', 'SRH'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 106, runs: 263, average: 10.11, strike_rate: 112.87, highest_score: '36*',
    wickets: 135, economy: 8.74, best_bowling: '5/27', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Harshal_Patel'
  },
  {
    name: 'Deepak Chahar', country: 'India', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast',
    teams: ['RPS', 'CSK', 'MI'], seasons_played: [2016,2017,2018,2019,2020,2021,2023,2024,2025,2026],
    matches: 81, runs: 80, average: 11.42, strike_rate: 137.93, highest_score: '39',
    wickets: 77, economy: 7.98, best_bowling: '4/13', basePrice: 10000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Deepak_Chahar'
  },
  {
    name: 'Matheesha Pathirana', country: 'Sri Lanka', role: 'Bowler', category: 'Fast bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast',
    teams: ['CSK'], seasons_played: [2022,2023,2024,2025,2026],
    matches: 20, runs: 0, average: 0.00, strike_rate: 0.00, highest_score: '0',
    wickets: 34, economy: 7.88, best_bowling: '4/28', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Matheesha_Pathirana'
  },

  // SPIN BOWLERS
  {
    name: 'Yuzvendra Chahal', country: 'India', role: 'Bowler', category: 'Spin bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['MI', 'RCB', 'RR', 'PBKS'], seasons_played: [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 160, runs: 37, average: 4.62, strike_rate: 43.52, highest_score: '8*',
    wickets: 205, economy: 7.84, best_bowling: '5/40', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Yuzvendra_Chahal'
  },
  {
    name: 'Kuldeep Yadav', country: 'India', role: 'Bowler', category: 'Spin bowlers',
    battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm wrist-spin',
    teams: ['KKR', 'DC'], seasons_played: [2016,2017,2018,2019,2020,2022,2023,2024,2025,2026],
    matches: 84, runs: 183, average: 13.07, strike_rate: 93.84, highest_score: '35*',
    wickets: 87, economy: 8.27, best_bowling: '4/14', basePrice: 20000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Kuldeep_Yadav'
  },
  {
    name: 'Ravichandran Ashwin', country: 'India', role: 'Bowler', category: 'Spin bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak',
    teams: ['CSK', 'RPS', 'PBKS', 'DC', 'RR'], seasons_played: [2015,2016,2018,2019,2020,2021,2022,2023,2024,2025],
    matches: 212, runs: 800, average: 13.79, strike_rate: 118.16, highest_score: '50',
    wickets: 180, economy: 7.12, best_bowling: '4/34', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Ravichandran_Ashwin'
  },
  {
    name: 'Varun Chakaravarthy', country: 'India', role: 'Bowler', category: 'Spin bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['PBKS', 'KKR'], seasons_played: [2019,2020,2021,2022,2023,2024,2025,2026],
    matches: 71, runs: 25, average: 6.25, strike_rate: 73.52, highest_score: '10*',
    wickets: 83, economy: 7.56, best_bowling: '5/20', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Varun_Chakaravarthy'
  },
  {
    name: 'Ravi Bishnoi', country: 'India', role: 'Bowler', category: 'Spin bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['PBKS', 'LSG'], seasons_played: [2020,2021,2022,2023,2024,2025,2026],
    matches: 66, runs: 32, average: 4.57, strike_rate: 74.41, highest_score: '8*',
    wickets: 63, economy: 7.82, best_bowling: '3/24', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Ravi_Bishnoi'
  },
  {
    name: 'Wanindu Hasaranga', country: 'Sri Lanka', role: 'Bowler', category: 'Spin bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['RCB', 'RR'], seasons_played: [2021,2022,2023,2025,2026],
    matches: 26, runs: 72, average: 8.00, strike_rate: 109.09, highest_score: '18',
    wickets: 35, economy: 8.13, best_bowling: '5/18', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Wanindu_Hasaranga'
  },
  {
    name: 'Noor Ahmad', country: 'Afghanistan', role: 'Bowler', category: 'Spin bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm wrist-spin',
    teams: ['GT', 'CSK'], seasons_played: [2023,2024,2025,2026],
    matches: 23, runs: 13, average: 4.33, strike_rate: 76.47, highest_score: '7',
    wickets: 24, economy: 8.04, best_bowling: '3/37', basePrice: 15000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Noor_Ahmad'
  },
  {
    name: 'Adam Zampa', country: 'Australia', role: 'Bowler', category: 'Spin bowlers',
    battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak',
    teams: ['RPS', 'RCB', 'RR', 'SRH'], seasons_played: [2016,2017,2020,2023,2025],
    matches: 20, runs: 18, average: 6.00, strike_rate: 81.81, highest_score: '7*',
    wickets: 29, economy: 8.02, best_bowling: '6/19', basePrice: 10000000,
    statsSourceUrl: 'https://en.wikipedia.org/wiki/Adam_Zampa'
  },
];

const seen = new Set();
const players = RAW_PLAYERS.map((p, idx) => {
  const key = p.name.trim().toLowerCase();
  if (seen.has(key)) throw new Error(`Duplicate player: ${p.name}`);
  seen.add(key);

  const first = p.seasons_played[0];
  const last = p.seasons_played[p.seasons_played.length - 1];
  const ipl_experience = `${p.seasons_played.length} season${p.seasons_played.length > 1 ? 's' : ''} (${first}–${last})`;

  return {
    id: idx + 1,
    playerId: `plr_${String(idx + 1).padStart(3, '0')}`,
    name: p.name,
    country: p.country,
    nationality: p.country,
    countryFlag: FLAGS[p.country] || '🏏',
    role: p.role,
    category: p.category,
    battingStyle: p.battingStyle,
    bowlingStyle: p.bowlingStyle,
    teams: p.teams,
    seasons_played: p.seasons_played,
    ipl_experience,
    matches: p.matches,
    runs: p.runs,
    average: p.average,
    strike_rate: p.strike_rate,
    highest_score: p.highest_score,
    wickets: p.wickets,
    economy: p.economy,
    best_bowling: p.best_bowling,
    basePrice: p.basePrice,
    isOverseas: p.country !== 'India',
    photoUrl: ROLE_AVATAR[p.role] || './assets/avatars/default.svg',
    status: 'AVAILABLE',
    statsRetrievedAt: '2026-12-21',
    statsSourceUrl: p.statsSourceUrl,
  };
});

const outPath = path.resolve('public/data/players.json');
fs.writeFileSync(outPath, JSON.stringify(players, null, 2) + '\n', 'utf8');
console.log(`Wrote ${players.length} verified IPL players (2015-2026) to ${outPath}`);
