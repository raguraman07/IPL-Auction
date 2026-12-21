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

// [name, country, primary_role, category, secondary_role, battingStyle, batting_position, bowling_type, bowlingStyle, is_wicketkeeper, teams, seasons_played, matches, runs, average, strike_rate, highest_score, wickets, economy, best_bowling, basePrice]
const DATA = [
  // BATTERS (30)
  ['Virat Kohli', 'India', 'Batter', 'Batters', 'Top-order Batter', 'Right-hand bat', 'Top-order', 'None', 'Right-arm medium', false, ['RCB'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 252, 8004, 38.66, 131.97, '113*', 4, 8.80, '2/25', 20000000],
  ['Rohit Sharma', 'India', 'Batter', 'Batters', 'Opening Batter', 'Right-hand bat', 'Opener', 'None', 'Right-arm offbreak', false, ['DC','MI'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 257, 6628, 29.72, 131.14, '109*', 15, 8.02, '4/6', 20000000],
  ['Shikhar Dhawan', 'India', 'Batter', 'Batters', 'Opening Batter', 'Left-hand bat', 'Opener', 'None', 'Right-arm offbreak', false, ['SRH','DC','PBKS'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024], 222, 6769, 35.25, 127.14, '106*', 4, 8.25, '1/7', 15000000],
  ['Suresh Raina', 'India', 'Batter', 'Batters', 'Top-order Batter', 'Left-hand bat', 'Top-order', 'None', 'Right-arm offbreak', false, ['CSK','GL'], [2015,2016,2017,2018,2019,2021], 205, 5528, 32.51, 136.73, '100*', 25, 7.38, '2/0', 15000000],
  ['Suryakumar Yadav', 'India', 'Batter', 'Batters', 'Middle-order Batter', 'Right-hand bat', 'Middle-order', 'None', 'Right-arm offbreak', false, ['KKR','MI'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 150, 3594, 32.37, 145.32, '103*', 0, null, '—', 20000000],
  ['Shreyas Iyer', 'India', 'Batter', 'Batters', 'Top-order Batter', 'Right-hand bat', 'Top-order', 'None', 'Right-arm legbreak', false, ['DC','KKR','PBKS'], [2015,2016,2017,2018,2019,2020,2021,2022,2024,2025,2026], 115, 3127, 32.23, 127.47, '96', 0, null, '—', 20000000],
  ['Ruturaj Gaikwad', 'India', 'Batter', 'Batters', 'Opening Batter', 'Right-hand bat', 'Opener', 'None', 'Right-arm offbreak', false, ['CSK'], [2020,2021,2022,2023,2024,2025,2026], 66, 2380, 41.75, 136.86, '108*', 0, null, '—', 15000000],
  ['Yashasvi Jaiswal', 'India', 'Batter', 'Batters', 'Opening Batter', 'Left-hand bat', 'Opener', 'None', 'Right-arm legbreak', false, ['RR'], [2020,2021,2022,2023,2024,2025,2026], 53, 1607, 32.14, 150.60, '124', 0, 12.00, '—', 15000000],
  ['Rinku Singh', 'India', 'Batter', 'Batters', 'Finisher', 'Left-hand bat', 'Finisher', 'None', 'Right-arm offbreak', false, ['KKR'], [2018,2019,2022,2023,2024,2025,2026], 46, 893, 30.79, 143.33, '67*', 0, null, '—', 10000000],
  ['Tilak Varma', 'India', 'Batter', 'Batters', 'Middle-order Batter', 'Left-hand bat', 'Middle-order', 'None', 'Right-arm offbreak', false, ['MI'], [2022,2023,2024,2025,2026], 38, 1156, 39.86, 146.32, '84*', 0, 10.50, '—', 10000000],
  ['David Warner', 'Australia', 'Batter', 'Batters', 'Opening Batter', 'Left-hand bat', 'Opener', 'None', 'Right-arm legbreak', false, ['DC','SRH'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024], 184, 6565, 40.52, 139.77, '126', 0, null, '—', 20000000],
  ['AB de Villiers', 'South Africa', 'Batter', 'Batters', 'Middle-order Batter', 'Right-hand bat', 'Middle-order', 'None', 'Right-arm medium', false, ['DC','RCB'], [2015,2016,2017,2018,2019,2020,2021], 184, 5162, 39.70, 151.68, '133*', 0, null, '—', 20000000],
  ['Chris Gayle', 'West Indies', 'Batter', 'Batters', 'Opening Batter', 'Left-hand bat', 'Opener', 'None', 'Right-arm offbreak', false, ['KKR','RCB','PBKS'], [2015,2016,2017,2018,2019,2020,2021], 142, 4965, 39.72, 148.96, '175*', 18, 7.55, '2/5', 15000000],
  ['Faf du Plessis', 'South Africa', 'Batter', 'Batters', 'Opening Batter', 'Right-hand bat', 'Opener', 'None', 'Right-arm legbreak', false, ['CSK','RPS','RCB','DC'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025], 145, 4571, 35.99, 136.36, '96', 0, null, '—', 15000000],
  ['Jos Buttler', 'England', 'Batter', 'Batters', 'Wicketkeeper Batter', 'Right-hand bat', 'Opener', 'None', '—', true, ['MI','RR','GT'], [2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 107, 3582, 38.10, 147.52, '124', 0, null, '—', 20000000],
  ['Steve Smith', 'Australia', 'Batter', 'Batters', 'Top-order Batter', 'Right-hand bat', 'Top-order', 'None', 'Right-arm legbreak', false, ['RR','RPS','DC'], [2015,2016,2017,2019,2020,2021], 103, 2485, 34.51, 128.09, '101', 0, null, '—', 10000000],
  ['Kane Williamson', 'New Zealand', 'Batter', 'Batters', 'Top-order Batter', 'Right-hand bat', 'Top-order', 'None', 'Right-arm offbreak', false, ['SRH','GT'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024], 79, 2128, 35.46, 125.61, '89', 0, null, '—', 10000000],
  ['David Miller', 'South Africa', 'Batter', 'Batters', 'Finisher', 'Left-hand bat', 'Finisher', 'None', 'Right-arm offbreak', false, ['PBKS','RR','GT','LSG'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 130, 2924, 36.55, 139.23, '101*', 0, null, '—', 15000000],
  ['Shimron Hetmyer', 'West Indies', 'Batter', 'Batters', 'Finisher', 'Left-hand bat', 'Finisher', 'None', '—', false, ['RCB','DC','RR'], [2019,2020,2021,2022,2023,2024,2025,2026], 72, 1243, 31.87, 153.07, '75', 0, null, '—', 10000000],
  ['Quinton de Kock', 'South Africa', 'Batter', 'Batters', 'Wicketkeeper Batter', 'Left-hand bat', 'Opener', 'None', '—', true, ['DC','RCB','MI','LSG','KKR'], [2015,2016,2018,2019,2020,2021,2022,2023,2024,2025], 107, 3157, 31.25, 134.22, '140*', 0, null, '—', 15000000],
  ['Travis Head', 'Australia', 'Batter', 'Batters', 'Opening Batter', 'Left-hand bat', 'Opener', 'None', 'Right-arm offbreak', false, ['RCB','SRH'], [2016,2017,2024,2025,2026], 25, 772, 36.76, 173.87, '102', 2, 10.60, '1/16', 20000000],
  ['Aiden Markram', 'South Africa', 'Batter', 'Batters', 'Top-order Batter', 'Right-hand bat', 'Top-order', 'Spin', 'Right-arm offbreak', false, ['PBKS','SRH','LSG'], [2021,2022,2023,2024,2025,2026], 44, 995, 29.26, 129.89, '68*', 2, 9.25, '1/8', 10000000],
  ['Heinrich Klaasen', 'South Africa', 'Batter', 'Batters', 'Middle-order Batter', 'Right-hand bat', 'Middle-order', 'None', 'Right-arm offbreak', true, ['RR','RCB','SRH'], [2018,2019,2023,2024,2025,2026], 35, 993, 38.19, 168.30, '104', 0, null, '—', 20000000],
  ['Shubman Gill', 'India', 'Batter', 'Batters', 'Opening Batter', 'Right-hand bat', 'Opener', 'None', 'Right-arm offbreak', false, ['KKR','GT'], [2018,2019,2020,2021,2022,2023,2024,2025,2026], 103, 3216, 37.83, 135.69, '129', 0, null, '—', 20000000],
  ['Prithvi Shaw', 'India', 'Batter', 'Batters', 'Opening Batter', 'Right-hand bat', 'Opener', 'None', 'Right-arm offbreak', false, ['DC'], [2018,2019,2020,2021,2022,2023,2024], 79, 1892, 23.94, 147.46, '99', 0, null, '—', 10000000],
  ['Manish Pandey', 'India', 'Batter', 'Batters', 'Middle-order Batter', 'Right-hand bat', 'Middle-order', 'None', 'Right-arm medium', false, ['KKR','SRH','LSG','DC'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025], 171, 3850, 29.16, 121.06, '114*', 0, null, '—', 7500000],
  ['Ajinkya Rahane', 'India', 'Batter', 'Batters', 'Top-order Batter', 'Right-hand bat', 'Top-order', 'None', 'Right-arm medium', false, ['RR','RPS','DC','KKR','CSK'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 185, 4642, 30.14, 123.42, '105*', 1, 5.00, '1/5', 10000000],
  ['Mayank Agarwal', 'India', 'Batter', 'Batters', 'Opening Batter', 'Right-hand bat', 'Opener', 'None', '—', false, ['RPS','PBKS','SRH'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024], 127, 2661, 22.74, 133.05, '106', 0, null, '—', 10000000],
  ['Devon Conway', 'New Zealand', 'Batter', 'Batters', 'Opening Batter', 'Left-hand bat', 'Opener', 'None', 'Right-arm medium', true, ['CSK'], [2022,2023,2025,2026], 23, 924, 48.63, 141.28, '92*', 0, null, '—', 15000000],
  ['Rishabh Pant', 'India', 'Batter', 'Batters', 'Wicketkeeper Batter', 'Left-hand bat', 'Middle-order', 'None', '—', true, ['DC','LSG'], [2016,2017,2018,2019,2020,2021,2022,2024,2025,2026], 111, 3284, 35.31, 148.93, '128*', 0, null, '—', 20000000],

  // ALL-ROUNDERS (20)
  ['Hardik Pandya', 'India', 'All-rounder', 'All-rounders', 'Pace All-rounder', 'Right-hand bat', 'Middle-order', 'Pace', 'Right-arm medium-fast', false, ['MI','GT'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 137, 2525, 28.69, 145.61, '91', 64, 9.06, '3/17', 20000000],
  ['Ravindra Jadeja', 'India', 'All-rounder', 'All-rounders', 'Spin All-rounder', 'Left-hand bat', 'Middle-order', 'Spin', 'Slow left-arm orthodox', false, ['CSK','GL','RR'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 240, 2959, 27.39, 129.72, '62*', 160, 7.62, '5/16', 20000000],
  ['Axar Patel', 'India', 'All-rounder', 'All-rounders', 'Spin All-rounder', 'Left-hand bat', 'Middle-order', 'Spin', 'Slow left-arm orthodox', false, ['PBKS','DC'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 150, 1653, 21.46, 130.87, '66', 123, 7.28, '4/21', 20000000],
  ['Ravichandran Ashwin', 'India', 'All-rounder', 'All-rounders', 'Bowling All-rounder', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm offbreak', false, ['CSK','RPS','PBKS','DC','RR'], [2015,2016,2018,2019,2020,2021,2022,2023,2024,2025], 212, 800, 13.79, 118.16, '50', 180, 7.12, '4/34', 15000000],
  ['Washington Sundar', 'India', 'All-rounder', 'All-rounders', 'Spin All-rounder', 'Left-hand bat', 'Middle-order', 'Spin', 'Right-arm offbreak', false, ['RPS','RCB','SRH','GT'], [2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 60, 378, 14.00, 116.30, '40*', 37, 7.55, '3/16', 10000000],
  ['Shivam Dube', 'India', 'All-rounder', 'All-rounders', 'Batting All-rounder', 'Left-hand bat', 'Middle-order', 'Pace', 'Right-arm medium', false, ['RCB','RR','CSK'], [2019,2020,2021,2022,2023,2024,2025,2026], 65, 1502, 30.04, 146.67, '95*', 5, 8.75, '2/29', 15000000],
  ['Andre Russell', 'West Indies', 'All-rounder', 'All-rounders', 'Pace All-rounder', 'Right-hand bat', 'Finisher', 'Pace', 'Right-arm fast', false, ['DC','KKR'], [2015,2016,2018,2019,2020,2021,2022,2023,2024,2025,2026], 127, 2484, 29.22, 174.92, '88*', 115, 9.33, '5/15', 20000000],
  ['Sunil Narine', 'West Indies', 'All-rounder', 'All-rounders', 'Spin All-rounder', 'Left-hand bat', 'Opener', 'Spin', 'Right-arm offbreak', false, ['KKR'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 177, 1534, 17.04, 165.83, '109', 180, 6.73, '5/19', 20000000],
  ['Dwayne Bravo', 'West Indies', 'All-rounder', 'All-rounders', 'Bowling All-rounder', 'Right-hand bat', 'Finisher', 'Pace', 'Right-arm medium', false, ['CSK','GL'], [2015,2016,2018,2019,2020,2021,2022], 161, 1560, 22.60, 129.56, '70*', 183, 8.38, '4/22', 15000000],
  ['Kieron Pollard', 'West Indies', 'All-rounder', 'All-rounders', 'Batting All-rounder', 'Right-hand bat', 'Finisher', 'Pace', 'Right-arm medium', false, ['MI'], [2015,2016,2017,2018,2019,2020,2021,2022], 189, 3412, 28.67, 147.32, '87*', 69, 8.78, '4/44', 15000000],
  ['Shane Watson', 'Australia', 'All-rounder', 'All-rounders', 'Batting All-rounder', 'Right-hand bat', 'Opener', 'Pace', 'Right-arm fast-medium', false, ['RR','RCB','CSK'], [2015,2016,2017,2018,2019,2020], 145, 3874, 30.99, 137.91, '117*', 92, 7.93, '4/29', 15000000],
  ['Glenn Maxwell', 'Australia', 'All-rounder', 'All-rounders', 'Batting All-rounder', 'Right-hand bat', 'Middle-order', 'Spin', 'Right-arm offbreak', false, ['PBKS','MI','DC','RCB'], [2015,2016,2017,2018,2020,2021,2022,2023,2024,2025], 134, 2771, 24.74, 156.73, '95', 37, 8.28, '2/15', 15000000],
  ['Marcus Stoinis', 'Australia', 'All-rounder', 'All-rounders', 'Pace All-rounder', 'Right-hand bat', 'Middle-order', 'Pace', 'Right-arm medium', false, ['PBKS','RCB','DC','LSG'], [2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 96, 1866, 28.27, 142.00, '124*', 43, 9.57, '4/15', 15000000],
  ['Cameron Green', 'Australia', 'All-rounder', 'All-rounders', 'Pace All-rounder', 'Right-hand bat', 'Top-order', 'Pace', 'Right-arm fast-medium', false, ['MI','RCB'], [2023,2024,2026], 29, 707, 41.58, 153.69, '100*', 16, 9.07, '2/12', 15000000],
  ['Sam Curran', 'England', 'All-rounder', 'All-rounders', 'Pace All-rounder', 'Left-hand bat', 'Middle-order', 'Pace', 'Left-arm medium-fast', false, ['PBKS','CSK'], [2019,2020,2021,2023,2024,2025,2026], 59, 883, 25.22, 136.47, '63*', 58, 9.65, '4/11', 15000000],
  ['Liam Livingstone', 'England', 'All-rounder', 'All-rounders', 'Batting All-rounder', 'Right-hand bat', 'Middle-order', 'Spin', 'Right-arm legbreak', false, ['RR','PBKS','RCB'], [2019,2021,2022,2023,2024,2025], 39, 939, 28.45, 162.45, '94', 11, 9.04, '3/27', 15000000],
  ['Moeen Ali', 'England', 'All-rounder', 'All-rounders', 'Spin All-rounder', 'Left-hand bat', 'Top-order', 'Spin', 'Right-arm offbreak', false, ['RCB','CSK','KKR'], [2018,2019,2020,2021,2022,2023,2024,2025], 67, 1162, 22.78, 141.53, '93', 35, 7.05, '4/26', 10000000],
  ['Ben Stokes', 'England', 'All-rounder', 'All-rounders', 'Pace All-rounder', 'Left-hand bat', 'Middle-order', 'Pace', 'Right-arm fast-medium', false, ['RPS','RR','CSK'], [2017,2018,2019,2020,2021,2023], 45, 935, 25.27, 133.95, '107*', 28, 8.64, '3/15', 15000000],
  ['Mitchell Marsh', 'Australia', 'All-rounder', 'All-rounders', 'Pace All-rounder', 'Right-hand bat', 'Top-order', 'Pace', 'Right-arm medium-fast', false, ['RPS','SRH','DC','LSG'], [2016,2020,2022,2023,2024,2025,2026], 42, 665, 19.55, 129.88, '89', 37, 8.51, '4/25', 10000000],
  ['Chris Morris', 'South Africa', 'All-rounder', 'All-rounders', 'Bowling All-rounder', 'Right-hand bat', 'Finisher', 'Pace', 'Right-arm fast-medium', false, ['RR','DC','RCB'], [2015,2016,2017,2018,2019,2020,2021], 81, 618, 22.07, 155.27, '82*', 95, 7.98, '4/23', 10000000],

  // WICKETKEEPERS (15)
  ['MS Dhoni', 'India', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Finisher', 'None', 'Right-arm medium', true, ['CSK','RPS'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025], 264, 5243, 39.12, 137.53, '84*', 0, null, '—', 20000000],
  ['Dinesh Karthik', 'India', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Finisher', 'None', '—', true, ['RCB','GL','KKR'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024], 257, 4842, 26.31, 135.36, '97*', 0, null, '—', 10000000],
  ['Sanju Samson', 'India', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Top-order', 'None', '—', true, ['RR','DC'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 168, 4419, 30.68, 138.96, '119', 0, null, '—', 20000000],
  ['KL Rahul', 'India', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Opener', 'None', '—', true, ['RCB','SRH','PBKS','LSG','DC'], [2016,2018,2019,2020,2021,2022,2023,2024,2025,2026], 132, 4683, 45.46, 134.60, '132*', 0, null, '—', 20000000],
  ['Ishan Kishan', 'India', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Left-hand bat', 'Opener', 'None', '—', true, ['GL','MI','SRH'], [2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 105, 2644, 28.43, 135.86, '99', 0, null, '—', 15000000],
  ['Jitesh Sharma', 'India', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Finisher', 'None', '—', true, ['PBKS','RCB'], [2022,2023,2024,2025,2026], 40, 730, 22.81, 151.13, '49*', 0, null, '—', 10000000],
  ['Wriddhiman Saha', 'India', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Opener', 'None', '—', true, ['PBKS','SRH','GT'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024], 170, 2934, 24.24, 127.56, '115*', 0, null, '—', 7500000],
  ['Robin Uthappa', 'India', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Top-order', 'None', 'Right-arm medium', true, ['KKR','RR','CSK'], [2015,2016,2017,2018,2019,2020,2021,2022], 205, 4952, 27.51, 130.35, '88', 0, null, '—', 10000000],
  ['Nicholas Pooran', 'West Indies', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Left-hand bat', 'Middle-order', 'None', '—', true, ['PBKS','SRH','LSG'], [2019,2020,2021,2022,2023,2024,2025,2026], 76, 1769, 32.16, 162.29, '77', 0, null, '—', 20000000],
  ['Jonny Bairstow', 'England', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Opener', 'None', '—', true, ['SRH','PBKS'], [2019,2020,2021,2022,2024,2025], 50, 1589, 34.54, 144.45, '114', 0, null, '—', 15000000],
  ['Alex Carey', 'Australia', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Left-hand bat', 'Middle-order', 'None', '—', true, ['DC'], [2020], 3, 32, 16.00, 110.34, '14*', 0, null, '—', 5000000],
  ['Matthew Wade', 'Australia', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Left-hand bat', 'Top-order', 'None', 'Right-arm medium', true, ['GT'], [2022,2024], 15, 183, 13.07, 112.96, '35', 0, null, '—', 5000000],
  ['Phil Salt', 'England', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Opener', 'None', 'Right-arm offbreak', true, ['DC','KKR','RCB'], [2023,2024,2025,2026], 21, 653, 34.36, 175.53, '89*', 0, null, '—', 15000000],
  ['Ryan Rickelton', 'South Africa', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Left-hand bat', 'Opener', 'None', '—', true, ['MI'], [2025,2026], 14, 388, 29.84, 150.97, '62*', 0, null, '—', 10000000],
  ['Rahmanullah Gurbaz', 'Afghanistan', 'Wicketkeeper', 'Wicketkeepers', 'Wicketkeeper Batter', 'Right-hand bat', 'Opener', 'None', '—', true, ['KKR'], [2023,2024,2025], 14, 289, 20.64, 133.79, '81', 0, null, '—', 10000000],

  // PACE BOWLERS (20)
  ['Jasprit Bumrah', 'India', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['MI'], [2015,2016,2017,2018,2019,2020,2021,2022,2024,2025,2026], 133, 69, 11.50, 92.00, '16*', 165, 7.30, '5/10', 20000000],
  ['Bhuvneshwar Kumar', 'India', 'Bowler', 'Fast bowlers', 'Fast-medium Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm medium-fast', false, ['SRH','RCB'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 176, 306, 9.00, 96.83, '27', 181, 7.56, '5/19', 15000000],
  ['Mohammed Shami', 'India', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['DC','PBKS','GT','SRH'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2025,2026], 110, 74, 6.16, 94.87, '21', 127, 8.44, '4/11', 20000000],
  ['Mohammed Siraj', 'India', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['SRH','RCB','GT'], [2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 93, 109, 13.62, 93.16, '14*', 93, 8.65, '4/21', 15000000],
  ['Arshdeep Singh', 'India', 'Bowler', 'Fast bowlers', 'Fast-medium Bowler', 'Left-hand bat', 'Lower-order', 'Pace', 'Left-arm medium-fast', false, ['PBKS'], [2019,2020,2021,2022,2023,2024,2025,2026], 65, 29, 7.25, 76.31, '10*', 76, 9.03, '5/32', 20000000],
  ['Harshal Patel', 'India', 'Bowler', 'Fast bowlers', 'Medium Pacer', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm medium-fast', false, ['RCB','DC','PBKS','SRH'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 106, 263, 10.11, 112.87, '36*', 135, 8.74, '5/27', 15000000],
  ['Deepak Chahar', 'India', 'Bowler', 'Fast bowlers', 'Fast-medium Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm medium-fast', false, ['RPS','CSK','MI'], [2016,2017,2018,2019,2020,2021,2023,2024,2025,2026], 81, 80, 11.42, 137.93, '39', 77, 7.98, '4/13', 10000000],
  ['Umesh Yadav', 'India', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['KKR','RCB','DC','GT'], [2015,2016,2017,2018,2019,2020,2022,2023,2024], 148, 128, 9.84, 96.24, '24*', 144, 8.46, '4/23', 10000000],
  ['Ishant Sharma', 'India', 'Bowler', 'Fast bowlers', 'Fast-medium Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast-medium', false, ['SRH','RPS','PBKS','DC','GT'], [2015,2016,2017,2019,2020,2021,2023,2024,2025], 110, 57, 9.50, 82.60, '10*', 92, 8.24, '5/12', 7500000],
  ['Avesh Khan', 'India', 'Bowler', 'Fast bowlers', 'Fast-medium Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast-medium', false, ['RCB','DC','LSG','RR'], [2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 63, 41, 10.25, 132.25, '12', 74, 8.91, '4/24', 10000000],
  ['Mitchell Starc', 'Australia', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Left-hand bat', 'Lower-order', 'Pace', 'Left-arm fast', false, ['RCB','KKR','DC'], [2015,2024,2025,2026], 41, 105, 13.12, 101.94, '29', 51, 8.21, '4/15', 20000000],
  ['Pat Cummins', 'Australia', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['KKR','DC','SRH'], [2015,2017,2020,2021,2022,2024,2025,2026], 58, 515, 17.75, 149.70, '66*', 63, 8.75, '4/34', 20000000],
  ['Josh Hazlewood', 'Australia', 'Bowler', 'Fast bowlers', 'Fast-medium Bowler', 'Left-hand bat', 'Lower-order', 'Pace', 'Right-arm fast-medium', false, ['CSK','RCB'], [2020,2021,2022,2023,2025,2026], 27, 19, 9.50, 73.07, '7*', 35, 8.06, '4/25', 15000000],
  ['Trent Boult', 'New Zealand', 'Bowler', 'Fast bowlers', 'Fast-medium Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Left-arm fast-medium', false, ['SRH','KKR','DC','MI','RR'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 104, 85, 10.62, 102.40, '17*', 121, 8.29, '4/18', 20000000],
  ['Lockie Ferguson', 'New Zealand', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['RPS','KKR','GT','RCB','PBKS'], [2017,2019,2020,2021,2022,2023,2024,2025], 45, 68, 22.66, 130.76, '24*', 46, 8.95, '4/28', 10000000],
  ['Kagiso Rabada', 'South Africa', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Left-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['DC','PBKS','GT'], [2017,2019,2020,2021,2022,2023,2024,2025,2026], 80, 206, 11.44, 107.85, '44', 117, 8.48, '4/21', 20000000],
  ['Anrich Nortje', 'South Africa', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['DC','KKR'], [2020,2021,2022,2023,2024,2025], 46, 49, 8.16, 100.00, '23*', 60, 8.96, '3/33', 15000000],
  ['Jofra Archer', 'England', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['RR','MI'], [2018,2019,2020,2023,2025,2026], 40, 199, 14.21, 154.26, '27*', 48, 7.43, '3/15', 15000000],
  ['Mark Wood', 'England', 'Bowler', 'Fast bowlers', 'Fast Bowler', 'Right-hand bat', 'Lower-order', 'Pace', 'Right-arm fast', false, ['CSK','LSG'], [2018,2023], 5, 12, 12.00, 100.00, '11', 11, 8.94, '5/14', 10000000],
  ['Mustafizur Rahman', 'Bangladesh', 'Bowler', 'Fast bowlers', 'Fast-medium Bowler', 'Left-hand bat', 'Lower-order', 'Pace', 'Left-arm fast-medium', false, ['SRH','MI','RR','DC','CSK'], [2016,2017,2018,2021,2022,2023,2024,2025], 57, 13, 6.50, 56.52, '8*', 61, 8.14, '4/29', 10000000],

  // SPIN BOWLERS (15)
  ['Yuzvendra Chahal', 'India', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['MI','RCB','RR','PBKS'], [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 160, 37, 4.62, 43.52, '8*', 205, 7.84, '5/40', 20000000],
  ['Kuldeep Yadav', 'India', 'Bowler', 'Spin bowlers', 'Left-arm Wrist Spinner', 'Left-hand bat', 'Lower-order', 'Spin', 'Left-arm wrist-spin', false, ['KKR','DC'], [2016,2017,2018,2019,2020,2022,2023,2024,2025,2026], 84, 183, 13.07, 93.84, '35*', 87, 8.27, '4/14', 20000000],
  ['Piyush Chawla', 'India', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Left-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['KKR','CSK','MI'], [2015,2016,2017,2018,2019,2020,2023,2024], 192, 624, 11.77, 110.24, '24*', 192, 7.96, '4/17', 7500000],
  ['Amit Mishra', 'India', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['DC','LSG'], [2015,2016,2017,2018,2019,2020,2021,2023,2024], 162, 381, 11.54, 89.22, '31', 174, 7.37, '5/17', 7500000],
  ['Varun Chakravarthy', 'India', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['PBKS','KKR'], [2019,2020,2021,2022,2023,2024,2025,2026], 71, 25, 6.25, 73.52, '10*', 83, 7.56, '5/20', 15000000],
  ['Rahul Chahar', 'India', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['RPS','MI','PBKS','SRH'], [2017,2019,2020,2021,2022,2023,2024,2025], 78, 127, 8.46, 98.44, '25*', 75, 7.72, '4/27', 10000000],
  ['Ravi Bishnoi', 'India', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['PBKS','LSG'], [2020,2021,2022,2023,2024,2025,2026], 66, 32, 4.57, 74.41, '8*', 63, 7.82, '3/24', 15000000],
  ['Karn Sharma', 'India', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Left-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['SRH','MI','CSK','RCB'], [2015,2016,2017,2018,2019,2020,2021,2023,2024,2025], 84, 350, 14.58, 117.44, '39*', 76, 8.39, '4/16', 7500000],
  ['Harbhajan Singh', 'India', 'Bowler', 'Spin bowlers', 'Off Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm offbreak', false, ['MI','CSK','KKR'], [2015,2016,2017,2018,2019,2021], 163, 833, 15.71, 137.91, '64', 150, 7.07, '5/18', 7500000],
  ['Adam Zampa', 'Australia', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['RPS','RCB','RR','SRH'], [2016,2017,2020,2023,2025], 20, 18, 6.00, 81.81, '7*', 29, 8.02, '6/19', 10000000],
  ['Rashid Khan', 'Afghanistan', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['SRH','GT'], [2017,2018,2019,2020,2021,2022,2023,2024,2025,2026], 121, 545, 14.72, 162.68, '79*', 149, 6.82, '4/24', 20000000],
  ['Imran Tahir', 'South Africa', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['DC','RPS','CSK'], [2015,2016,2017,2018,2019,2020,2021], 59, 33, 8.25, 84.61, '13*', 82, 7.76, '4/12', 10000000],
  ['Mujeeb Ur Rahman', 'Afghanistan', 'Bowler', 'Spin bowlers', 'Off Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm offbreak', false, ['PBKS','SRH'], [2018,2019,2020,2021], 19, 11, 2.75, 84.61, '6*', 19, 8.18, '3/27', 7500000],
  ['Wanindu Hasaranga', 'Sri Lanka', 'Bowler', 'Spin bowlers', 'Leg Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Right-arm legbreak', false, ['RCB','RR'], [2021,2022,2023,2025,2026], 26, 72, 8.00, 109.09, '18', 35, 8.13, '5/18', 15000000],
  ['Tabraiz Shamsi', 'South Africa', 'Bowler', 'Spin bowlers', 'Left-arm Wrist Spinner', 'Right-hand bat', 'Lower-order', 'Spin', 'Left-arm wrist-spin', false, ['RCB','RR'], [2016,2021], 5, 2, 2.00, 40.00, '2*', 3, 9.00, '1/21', 5000000],
];

const seen = new Set();
const players = DATA.map((r, idx) => {
  const [name, country, primary_role, category, secondary_role, battingStyle, batting_position, bowling_type, bowlingStyle, is_wicketkeeper, teams, seasons_played, matches, runs, average, strike_rate, highest_score, wickets, economy, best_bowling, basePrice] = r;
  const key = name.trim().toLowerCase();
  if (seen.has(key)) throw new Error(`Duplicate player: ${name}`);
  seen.add(key);

  const first = seasons_played[0];
  const last = seasons_played[seasons_played.length - 1];
  const ipl_experience = `${seasons_played.length} season${seasons_played.length > 1 ? 's' : ''} (${first}–${last})`;

  return {
    id: idx + 1,
    playerId: `plr_${String(idx + 1).padStart(3, '0')}`,
    name,
    country,
    nationality: country,
    countryFlag: FLAGS[country] || '🏏',
    role: primary_role,
    primary_role,
    secondary_role,
    category,
    battingStyle,
    batting_position,
    bowling_type,
    bowlingStyle,
    is_wicketkeeper,
    teams,
    seasons_played,
    ipl_experience,
    matches,
    runs,
    average,
    strike_rate,
    highest_score,
    wickets,
    economy,
    best_bowling,
    basePrice,
    isOverseas: country !== 'India',
    photoUrl: ROLE_AVATAR[primary_role] || './assets/avatars/default.svg',
    status: 'AVAILABLE',
    statsRetrievedAt: '2026-12-21',
  };
});

const outPath = path.resolve('public/data/players.json');
fs.writeFileSync(outPath, JSON.stringify(players, null, 2) + '\n', 'utf8');
console.log(`Wrote ${players.length} IPL players to ${outPath}`);
