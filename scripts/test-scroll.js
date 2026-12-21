const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PUB = path.resolve(__dirname, '..', 'public');
const MIME = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.svg':'image/svg+xml', '.png':'image/png', '.json':'application/json' };

const server = http.createServer((req, res) => {
  const u = (req.url || '/').split('?')[0];
  const f = path.join(PUB, u === '/' ? 'index.html' : u);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  } else { res.writeHead(404); res.end(); }
});

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  const cdpPort = 9335;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${cdpPort}`, 'about:blank'
  ]);
  try {
    for (let i = 0; i < 40; i++) {
      try { const r = await fetch(`http://127.0.0.1:${cdpPort}/json/version`); if (r.ok) break; } catch {}
      await new Promise(r => setTimeout(r, 200));
    }
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const ws = new WebSocket((targets.find(t => t.type === 'page') || targets[0]).webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);
    let id = 0;
    const send = (method, params = {}) => new Promise((res, rej) => {
      const mid = ++id;
      const h = (m) => { const d = JSON.parse(m.data); if (d.id === mid) { ws.removeEventListener('message', h); d.error ? rej(d.error) : res(d.result); } };
      ws.addEventListener('message', h);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
    await send('Page.enable');
    await send('Runtime.enable');

    for (const [w, h] of [[320,568],[360,800],[375,812],[390,844],[430,932],[768,1024],[1366,768]]) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 1024 });
      await send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
      await new Promise(r => setTimeout(r, 450));
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: Math.floor(w/2), y: Math.floor(h/2), deltaX: 0, deltaY: 600 });
      await new Promise(r => setTimeout(r, 350));
      const res = await send('Runtime.evaluate', {
        expression: '({ scrollY: Math.round(window.scrollY), scrollHeight: document.documentElement.scrollHeight, scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })',
        returnByValue: true
      });
      const v = res.result.value;
      const ok = v.scrollY > 0 && v.scrollWidth <= v.innerWidth;
      console.log(`${ok ? 'PASS' : 'FAIL'} ${w}x${h} | scrollY=${v.scrollY}px | scrollHeight=${v.scrollHeight}px | sw=${v.scrollWidth}/${v.innerWidth}`);
      if (!ok) throw new Error(`Scroll failed at ${w}x${h}`);
    }
    ws.close();
  } finally {
    chrome.kill();
    server.close();
  }
});
