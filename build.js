// exe 빌드: node build.js  →  dist\LoanRepay.exe
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

process.chdir(__dirname);
const out = path.join('dist', 'LoanRepay.exe');
const run = (cmd) => execSync(cmd, { stdio: 'inherit' });

(async () => { // resedit은 ESM이라 import()

fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('sea-config.json', JSON.stringify({
  main: 'main.js',
  output: 'sea-prep.blob',
  assets: { 'index.html': 'www/index.html', 'icon.svg': 'www/icon.svg' }, // www = 안드로이드 앱과 같이 씀
  disableExperimentalSEAWarning: true,
}));
run('node --experimental-sea-config sea-config.json');

// node.exe 복사 + 아이콘 교체 (postject 전에 해야 blob이 안 깨짐)
const R = await import('resedit');
const exe = R.NtExecutable.from(fs.readFileSync(process.execPath), { ignoreCert: true });
const res = R.NtExecutableResource.from(exe);
const group = R.Resource.IconGroupEntry.fromEntries(res.entries)[0];
const ico = R.Data.IconFile.from(fs.readFileSync('icon.ico'));
R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, group.id, group.lang, ico.icons.map((i) => i.data));
res.outputResource(exe);
fs.writeFileSync(out, Buffer.from(exe.generate()));
run(`npx --yes postject@1.0.0-alpha.6 "${out}" NODE_SEA_BLOB sea-prep.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2 --overwrite`);

// 콘솔 창 숨김: PE 헤더 Subsystem 3(CONSOLE) → 2(WINDOWS)
const buf = fs.readFileSync(out);
const sub = buf.readUInt32LE(0x3c) + 0x5c;
if (buf.readUInt16LE(sub) !== 3) throw new Error('unexpected subsystem ' + buf.readUInt16LE(sub));
buf.writeUInt16LE(2, sub);
fs.writeFileSync(out, buf);

fs.rmSync('sea-config.json'); fs.rmSync('sea-prep.blob');
console.log('built', path.resolve(out));
})();
