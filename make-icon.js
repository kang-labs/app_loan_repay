// SVG → 크기별 PNG + icon.ico (Edge 헤드리스로 렌더)
// 사용: node make-icon.js <icon.svg> [출력폴더]
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const SIZES = [16, 24, 32, 48, 64, 256];
const svgPath = path.resolve(process.argv[2]);
const outDir = path.resolve(process.argv[3] || path.dirname(svgPath));
const name = path.basename(svgPath, '.svg');
const edge = ['ProgramFiles(x86)', 'ProgramFiles'].map((v) => path.join(process.env[v] || '', 'Microsoft\\Edge\\Application\\msedge.exe')).find(fs.existsSync);
if (!edge) throw new Error('msedge.exe not found');

const svg = fs.readFileSync(svgPath, 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-'));
const pngs = SIZES.map((s) => {
  const html = path.join(tmp, `${s}.html`);
  fs.writeFileSync(html, `<html><body style="margin:0;background:transparent">${svg.replace('<svg', `<svg width="${s}" height="${s}"`)}</body></html>`);
  const png = path.join(outDir, `${name}-${s}.png`);
  execFileSync(edge, ['--headless', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
    `--window-size=${s},${s}`, `--screenshot=${png}`, html], { stdio: 'ignore' });
  return fs.readFileSync(png);
});

// ICO: 헤더 + 항목(16B씩) + PNG 데이터 그대로
const head = Buffer.alloc(6 + 16 * SIZES.length);
head.writeUInt16LE(1, 2); head.writeUInt16LE(SIZES.length, 4);
let offset = head.length;
SIZES.forEach((s, i) => {
  const e = 6 + 16 * i;
  head[e] = s >= 256 ? 0 : s; head[e + 1] = s >= 256 ? 0 : s; // 0 = 256
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
fs.writeFileSync(path.join(outDir, `${name}.ico`), Buffer.concat([head, ...pngs]));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('ok', path.join(outDir, `${name}.ico`));
