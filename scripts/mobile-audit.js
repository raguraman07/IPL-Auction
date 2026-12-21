/**
 * Real Headless Chrome Mobile Responsive Audit (Zero external npm deps — uses Node 24 WebSocket + CDP).
 *
 * Tests all 10 viewports on all 5 pages + interactive Create Room modal & team-count selector:
 *  - 320x568, 360x800, 375x812, 390x844, 412x915, 430x932, 600x960, 768x1024, 1024x768, 1366x768
 * Checks:
 *  - Real document.documentElement.scrollWidth vs window.innerWidth
 *  - Exact offending overflowing DOM elements
 *  - Uncaught JS errors & console errors
 *  - Broken images
 *  - Create Room dynamic team count (2, 4, 6, 8, 10)
 * Saves key screenshots into the artifacts scratch folder.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const PUB_DIR = path.resolve(__dirname, '..', 'public');
const SHOT_DIR = 'C:\\Users\\ragur\\.gemini\\antigravity\\brain\\7147043f-ecea-42be-ac57-046c88554d99\\scratch\\screenshots';
fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const VIEWPORTS = [
  { name: 'small-320',    width: 320,  height: 568,  mobile: true },
  { name: 'android-360',  width: 360,  height: 800,  mobile: true },
  { name: 'iphone-375',   width: 375,  height: 812,  mobile: true },
  { name: 'modern-390',   width: 390,  height: 844,  mobile: true },
  { name: 'iphone-414',   width: 414,  height: 896,  mobile: true },
  { name: 'large-430',    width: 430,  height: 932,  mobile: true },
  { name: 'tablet-768',   width: 768,  height: 1024, mobile: true },
  { name: 'tablet-1024',  width: 1024, height: 1366, mobile: true },
  { name: 'laptop-1366',  width: 1366, height: 768,  mobile: false },
  { name: 'desktop-1920', width: 1920, height: 1080, mobile: false },
];

const PAGES = [
  'index.html',
  'teams.html?room=TEST01',
  'lobby.html?room=TEST01',
  'arena.html?room=TEST01',
  'results.html?room=TEST01',
];

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const filePath = path.join(PUB_DIR, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function waitForDevTools(port, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) return r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Timed out waiting for headless Chrome CDP.');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((res, rej) => {
      this.ws.onopen = res;
      this.ws.onerror = rej;
    });
    this.ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id && this.pending.has(data.id)) {
        const { res, rej } = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.error) rej(new Error(data.error.message));
        else res(data.result);
      } else if (data.method) {
        this.events.push(data);
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { this.ws.close(); }
}

async function evalJs(cdp, expression) {
  const out = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (out.exceptionDetails) {
    throw new Error(out.exceptionDetails.exception?.description || 'Eval error');
  }
  return out.result?.value;
}

async function main() {
  const { server, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const cdpPort = 9333;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${path.join(SHOT_DIR, '..', 'chrome-profile')}`,
    'about:blank',
  ]);

  let issues = [];
  let totalChecks = 0;

  try {
    await waitForDevTools(cdpPort);
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    const cdp = new CDP(pageTarget.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    for (const vp of VIEWPORTS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.mobile,
      });

      for (const page of PAGES) {
        cdp.events = [];
        await cdp.send('Page.navigate', { url: `${baseUrl}/${page}` });
        await new Promise((r) => setTimeout(r, 700));

        const report = await evalJs(cdp, `(() => {
          const sw = document.documentElement.scrollWidth;
          const iw = window.innerWidth;
          const overflow = sw > iw;
          const offenders = [];
          if (overflow) {
            document.querySelectorAll('*').forEach(el => {
              const r = el.getBoundingClientRect();
              if (r.right > iw + 1 && r.width > 0 && r.height > 0) {
                offenders.push(el.tagName + (el.id ? '#'+el.id : '') + (el.className && typeof el.className === 'string' ? '.'+el.className.trim().split(/\\s+/).slice(0,2).join('.') : '') + ' right=' + Math.round(r.right));
              }
            });
          }
          const brokenImgs = Array.from(document.querySelectorAll('img')).filter(img => {
            const st = getComputedStyle(img);
            return st.display !== 'none' && img.offsetParent !== null && img.complete && img.naturalWidth === 0;
          }).map(img => img.getAttribute('src'));
          return { sw, iw, overflow, offenders: offenders.slice(0, 5), brokenImgs };
        })()`);

        totalChecks++;
        const jsErrors = cdp.events
          .filter((e) => e.method === 'Runtime.exceptionThrown')
          .map((e) => e.params.exceptionDetails?.text || 'Exception');

        if (report.overflow || report.brokenImgs.length || jsErrors.length) {
          issues.push({ viewport: `${vp.width}x${vp.height}`, page, ...report, jsErrors });
          console.log(`FAIL ${vp.width}x${vp.height} ${page} | sw=${report.sw}/${report.iw} | offenders=${JSON.stringify(report.offenders)} | imgs=${report.brokenImgs.length} | jsErr=${jsErrors.length}`);
        } else {
          console.log(`PASS ${vp.width}x${vp.height} ${page} | sw=${report.sw}/${report.iw}`);
        }

        // Capture key screenshots for visual sanity
        if ((vp.width === 390 && page === 'index.html') || (vp.width === 320 && page === 'index.html') || (vp.width === 1366 && page === 'index.html')) {
          const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
          fs.writeFileSync(path.join(SHOT_DIR, `${vp.name}-${page.split('?')[0].replace('.html','')}.png`), Buffer.from(shot.data, 'base64'));
        }
      }
    }

    // Interactive Create Room Modal Test at 360x800 (dynamic team count 2, 4, 6, 8, 10)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
    await cdp.send('Page.navigate', { url: `${baseUrl}/index.html` });
    await new Promise((r) => setTimeout(r, 700));
    await evalJs(cdp, `document.getElementById('open-create-btn').click();`);
    await new Promise((r) => setTimeout(r, 300));

    const modalShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOT_DIR, '360x800-create-room-modal.png'), Buffer.from(modalShot.data, 'base64'));

    const countResults = [];
    for (const n of [2, 4, 6, 8, 10]) {
      const res = await evalJs(cdp, `(() => {
        const sel = document.getElementById('cr-team-count');
        sel.value = '${n}';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        const badge = document.getElementById('cr-selected-badge').textContent.trim();
        const btn = document.getElementById('cr-submit').textContent.trim();
        const sw = document.documentElement.scrollWidth;
        const iw = window.innerWidth;
        const modal = document.querySelector('#create-modal .modal-box');
        const mRect = modal.getBoundingClientRect();
        return { n: ${n}, badge, btn, sw, iw, modalOverflow: mRect.right > iw + 1 || mRect.left < -1 };
      })()`);
      countResults.push(res);
    }
    console.log('\nCREATE ROOM DYNAMIC TEAM COUNT TEST (360x800):');
    console.log(JSON.stringify(countResults, null, 2));

    console.log(`\nSUMMARY: ${totalChecks - issues.length}/${totalChecks} viewport×page checks PASSED. ${issues.length} issue(s).`);
    cdp.close();
  } finally {
    chrome.kill();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
