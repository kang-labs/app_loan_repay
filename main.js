// 학자금 의무상환액 계산기: 로컬 서버 + Edge 앱 창
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');

let sea = null;
try { sea = require('node:sea'); } catch {}
const isSea = !!(sea && sea.isSea());

const APP_ID = 'loan-repay';
const PORTS = [47831, 47832, 47833, 47834, 47835];
const PING_TIMEOUT = 20000; // 창 닫힘 판단 (백그라운드 탭 타이머 지연 고려)

const LOG = path.join(os.tmpdir(), 'loan-repay.log');
const log = (m) => { try { fs.appendFileSync(LOG, `${new Date().toISOString()} ${m}\n`); } catch {} };
process.on('uncaughtException', (e) => { log(e.stack || e); process.exit(1); });

const asset = (name) => isSea ? sea.getAsset(name, 'utf8') : fs.readFileSync(path.join(__dirname, 'www', name), 'utf8');
const html = asset('index.html');
const icon = asset('icon.svg');

// 앱 설정·데이터: 사용자별 %APPDATA%\LoanRepay (연도별 입력값 + 언어)
const dataFile = path.join(process.env.APPDATA || os.homedir(), 'LoanRepay', 'data.json');

function saveData(text) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile + '.tmp', text);
  fs.renameSync(dataFile + '.tmp', dataFile); // 쓰다 끊겨도 원본 유지
}

let lastPing = Date.now() + 30000; // 첫 창 뜨는 시간 여유

const server = http.createServer((req, res) => {
  if (req.url === '/ping') { lastPing = Date.now(); return res.end(APP_ID); }
  if (req.url === '/favicon.svg') { res.setHeader('Content-Type', 'image/svg+xml'); return res.end(icon); }
  if (req.url === '/data' && req.method === 'GET') {
    let text = '{}';
    try { text = fs.readFileSync(dataFile, 'utf8'); } catch {}
    res.setHeader('Content-Type', 'application/json');
    return res.end(text);
  }
  if (req.url === '/data' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try { JSON.parse(body); saveData(body); res.end('ok'); }
      catch (e) { log(e.message); res.statusCode = 400; res.end('error'); }
    });
    return;
  }
  if (req.url === '/data' && req.method === 'DELETE') {
    // 모든 데이터 지우기: data.json과 백업(data.*) 전부
    try {
      const dir = path.dirname(dataFile);
      if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.startsWith('data.')) fs.rmSync(path.join(dir, f), { force: true });
      res.end('ok');
    } catch (e) { log(e.message); res.statusCode = 500; res.end('error'); }
    return;
  }
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end(html);
  }
  res.statusCode = 404; res.end();
});

function findBrowser() {
  const pf = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const rel = ['Microsoft\\Edge\\Application\\msedge.exe', 'Google\\Chrome\\Application\\chrome.exe'];
  for (const r of rel) for (const p of pf) {
    const f = path.join(p, r);
    if (fs.existsSync(f)) return f;
  }
  return null;
}

function openWindow(url) {
  const browser = findBrowser();
  const opt = { detached: true, stdio: 'ignore', windowsHide: true };
  if (browser) {
    const profile = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'LoanRepay', 'browser');
    spawn(browser, [`--app=${url}`, `--user-data-dir=${profile}`, '--no-first-run',
      '--no-default-browser-check', '--window-size=1000,860'], opt).unref();
  } else {
    spawn('cmd', ['/c', 'start', '', url], opt).unref(); // 기본 브라우저 (일반 탭)
  }
}

// 포트가 이미 우리 앱이면 창만 다시 연다
function isOurs(port) {
  return new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port, path: '/ping', timeout: 1500 }, (r) => {
      let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => resolve(b === APP_ID));
    }).on('error', () => resolve(false)).on('timeout', function () { this.destroy(); resolve(false); });
  });
}

async function start(i = 0) {
  if (i >= PORTS.length) { log('no free port'); process.exit(1); }
  const port = PORTS[i];
  const url = `http://127.0.0.1:${port}/`;
  if (await isOurs(port)) { openWindow(url); return setTimeout(() => process.exit(0), 500); }
  server.once('error', (e) => {
    if (e.code === 'EADDRINUSE') return start(i + 1);
    log(e.stack); process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    log(`listening ${url} data=${dataFile}`);
    openWindow(url);
    setInterval(() => { if (Date.now() - lastPing > PING_TIMEOUT) process.exit(0); }, 2000);
  });
}

start();
