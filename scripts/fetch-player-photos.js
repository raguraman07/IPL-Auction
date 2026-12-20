/**
 * Downloads verified CC-licensed / Public Domain real cricket player portraits
 * from Wikipedia/Wikimedia Commons into public/assets/players/player-images/.
 *
 * Strictly checks extmetadata.LicenseShortName BEFORE downloading.
 * Records exact filename, player name, source URL, author, licence, and attribution.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const IMG_DIR = path.join(ROOT, 'public', 'assets', 'players', 'player-images');
const PLAYERS_JSON = path.join(ROOT, 'public', 'data', 'players.json');
const CREDITS_JSON = path.join(__dirname, 'downloaded-credits.json');

fs.mkdirSync(IMG_DIR, { recursive: true });

const USER_AGENT = 'IPLAuctionArena/1.0 (https://github.com/example; educational cricket game)';

function slugify(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isReusableLicense(licenseShort, usageTerms) {
  const txt = `${licenseShort || ''} ${usageTerms || ''}`.toLowerCase();
  if (!txt.trim()) return false;
  if (txt.includes('fair use') || txt.includes('non-free') || txt.includes('copyrighted')) return false;
  return (
    txt.includes('cc by') ||
    txt.includes('cc-by') ||
    txt.includes('cc0') ||
    txt.includes('public domain') ||
    txt.includes('creative commons attribution') ||
    txt.includes('godl')
  );
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function resolvePlayerPortrait(playerName) {
  // 1. Get main Wikipedia article pageimage filename
  const wpUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(playerName)}&prop=pageimages&piprop=name|thumbnail&pithumbsize=400&redirects=1&format=json`;
  const wp = await fetchJson(wpUrl);
  const pages = Object.values(wp.query?.pages || {});
  const page = pages[0];
  if (!page || page.missing !== undefined || !page.pageimage) return null;

  const fileTitle = `File:${page.pageimage}`;
  // 2. Check exact license & author on Wikimedia Commons
  const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(fileTitle)}&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=400&format=json`;
  const commons = await fetchJson(commonsUrl);
  const cPages = Object.values(commons.query?.pages || {});
  const info = cPages[0]?.imageinfo?.[0];
  if (!info || !info.mime?.startsWith('image/jpeg') && !info.mime?.startsWith('image/png')) return null;

  const meta = info.extmetadata || {};
  const license = stripHtml(meta.LicenseShortName?.value || '');
  const usageTerms = stripHtml(meta.UsageTerms?.value || '');
  if (!isReusableLicense(license, usageTerms)) {
    return { skipped: true, reason: `Non-reusable license: ${license || usageTerms || 'unknown'}`, playerName };
  }

  const downloadUrl = info.thumburl || info.url;
  const sourceUrl = info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(fileTitle.replace(/ /g, '_'))}`;
  const author = stripHtml(meta.Artist?.value || meta.Credit?.value || 'See source page');
  const attribution = stripHtml(meta.Attribution?.value || `${author} (${license})`);

  return {
    playerName,
    fileTitle,
    downloadUrl,
    sourceUrl,
    author,
    license,
    attribution,
    ext: info.mime === 'image/png' ? 'png' : 'jpg',
  };
}

async function main() {
  const targetNames = [
    'Virat Kohli',
    'Rohit Sharma',
    'Suryakumar Yadav',
    'Shubman Gill',
    'Yashasvi Jaiswal',
    'Ruturaj Gaikwad',
    'Shreyas Iyer',
    'Rinku Singh',
    'MS Dhoni',
    'Rishabh Pant',
    'KL Rahul',
    'Sanju Samson',
    'Ishan Kishan',
    'Hardik Pandya',
    'Ravindra Jadeja',
    'Axar Patel',
    'Jasprit Bumrah',
    'Mohammed Shami',
    'Mohammed Siraj',
    'Arshdeep Singh',
    'Kuldeep Yadav',
    'Yuzvendra Chahal',
    'Ravichandran Ashwin',
    'Bhuvneshwar Kumar',
    'Travis Head',
    'Steve Smith',
    'David Warner',
    'Pat Cummins',
    'Mitchell Starc',
    'Josh Hazlewood',
    'Glenn Maxwell',
    'Jos Buttler',
    'Ben Stokes',
    'Kane Williamson',
    'Trent Boult',
    'Kagiso Rabada',
    'Quinton de Kock',
    'Rashid Khan',
    'Andre Russell',
    'Sunil Narine',
    'Nicholas Pooran',
    'Heinrich Klaasen',
    'Faf du Plessis',
    'David Miller',
  ];

  const players = JSON.parse(fs.readFileSync(PLAYERS_JSON, 'utf8'));
  const credits = [];
  const skipped = [];

  for (const name of targetNames) {
    try {
      const info = await resolvePlayerPortrait(name);
      if (!info) {
        skipped.push({ name, reason: 'No matching Wikipedia portrait found' });
        continue;
      }
      if (info.skipped) {
        skipped.push({ name, reason: info.reason });
        continue;
      }

      const imgRes = await fetch(info.downloadUrl, { headers: { 'User-Agent': USER_AGENT } });
      if (!imgRes.ok) {
        skipped.push({ name, reason: `Download failed HTTP ${imgRes.status}` });
        continue;
      }
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (buf.length < 3000) {
        skipped.push({ name, reason: `File too small (${buf.length} bytes)` });
        continue;
      }

      const filename = `${slugify(name)}.${info.ext}`;
      const outPath = path.join(IMG_DIR, filename);
      fs.writeFileSync(outPath, buf);

      // Update players.json entry if player exists
      const match = players.find((p) => p.name.toLowerCase() === name.toLowerCase());
      if (match) {
        match.photoUrl = `./assets/players/player-images/${filename}`;
        match.hasRealPhoto = true;
      }

      credits.push({
        filename,
        playerName: name,
        sourceUrl: info.sourceUrl,
        author: info.author.slice(0, 140),
        license: info.license,
        attribution: info.attribution.slice(0, 200),
        sizeKB: Math.round((buf.length / 1024) * 10) / 10,
      });

      console.log(`OK: ${filename} (${Math.round(buf.length / 1024)} KB) — ${info.license}`);
      // Gentle rate limit to respect Wikimedia Commons API
      await new Promise((r) => setTimeout(r, 250));
    } catch (err) {
      skipped.push({ name, reason: err.message });
      console.warn(`SKIP ${name}: ${err.message}`);
    }
  }

  // Ensure players without downloaded photos point cleanly to placeholder path (no 404 network errors!)
  for (const p of players) {
    if (!p.hasRealPhoto) {
      const expected = path.join(IMG_DIR, `${slugify(p.name)}.jpg`);
      if (!fs.existsSync(expected)) {
        p.photoUrl = './assets/placeholders/player-placeholder.svg';
      }
    }
    delete p.hasRealPhoto;
  }

  fs.writeFileSync(PLAYERS_JSON, JSON.stringify(players, null, 2), 'utf8');
  fs.writeFileSync(CREDITS_JSON, JSON.stringify({ credits, skipped }, null, 2), 'utf8');
  console.log(`\nDONE: Downloaded ${credits.length} verified CC/PD portraits. Skipped ${skipped.length}.`);
}

main();
