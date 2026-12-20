const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'downloaded-credits.json'), 'utf8'));

const esc = (s) => String(s || '').replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim();

const lines = [
  '# Image Credits & Licences — IPL Auction Arena',
  '',
  '## Team Logo Emblems (`public/assets/teams/`)',
  '',
  '> **Trademark Notice:** Official IPL franchise logos are registered trademarks owned by their respective franchises and are not released under open reuse licences. To keep this project copyright-safe, all six team logos below are **original locally generated PNG emblems** styled in franchise-inspired colors.',
  '',
  '| Filename | Team | Source | Creator / Author | Licence | Attribution |',
  '|---|---|---|---|---|---|',
  '| `csk.png` | Chennai Super Kings (CSK) | Generated locally in project | IPL Auction Arena Project | Original project asset | None required |',
  '| `mi.png` | Mumbai Indians (MI) | Generated locally in project | IPL Auction Arena Project | Original project asset | None required |',
  '| `rcb.png` | Royal Challengers Bengaluru (RCB) | Generated locally in project | IPL Auction Arena Project | Original project asset | None required |',
  '| `kkr.png` | Kolkata Knight Riders (KKR) | Generated locally in project | IPL Auction Arena Project | Original project asset | None required |',
  '| `rr.png` | Rajasthan Royals (RR) | Generated locally in project | IPL Auction Arena Project | Original project asset | None required |',
  '| `srh.png` | Sunrisers Hyderabad (SRH) | Generated locally in project | IPL Auction Arena Project | Original project asset | None required |',
  '',
  '## Real Cricket Player Portraits (`public/assets/players/player-images/`)',
  '',
  `All **${data.credits.length}** player portraits below were downloaded from Wikimedia Commons after verifying an explicit open-reuse licence (\`CC BY\`, \`CC BY-SA\`, \`CC0\`, \`Public domain\`, or \`GODL-India\`).`,
  '',
  '| Filename | Player Name | Source URL | Creator / Author | Licence | Attribution Requirement |',
  '|---|---|---|---|---|---|',
];

for (const c of data.credits) {
  lines.push(
    `| \`${esc(c.filename)}\` | ${esc(c.playerName)} | [Wikimedia Commons](${c.sourceUrl}) | ${esc(c.author)} | ${esc(c.license)} | ${esc(c.attribution)} |`
  );
}

lines.push(
  '',
  '## Placeholders (`public/assets/placeholders/`)',
  '',
  '| Filename | Purpose | Licence |',
  '|---|---|---|',
  '| `player-placeholder.svg` | Fallback portrait for players without a local CC photo | Original project asset |',
  '| `team-placeholder.svg` | Fallback shield if a team logo fails to load | Original project asset |',
  ''
);

const out = path.join(ROOT, 'public', 'assets', 'image-credits', 'image-credits.md');
fs.writeFileSync(out, lines.join('\n'), 'utf8');
console.log(`Wrote ${out} (${data.credits.length} real player credits + 6 team emblems + 2 placeholders).`);
