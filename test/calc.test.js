const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../www/calc.js');

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

test('SPEC 예: 의무상환액 1,938,562', () => {
  const r = C.repay({ sal: 34340000, b2: 3422930, b8: 2146260, thr: 18980000, bal: 0, vol: 0 });
  assert.strictEqual(Math.round(r.mand), 1938562);
  assert.strictEqual(r.capped, false);
});

test('고시 총급여 기준 → 소득금액 기준', () => {
  for (const [g, thr] of [[28510000, 18980000], [30370000, 20560000], [32400000, 22290000]])
    near(g - C.earnedIncomeDeduction(g), thr, 10000);
});

test('근로소득공제 한도 2천만 원', () => {
  assert.strictEqual(C.earnedIncomeDeduction(1e9), 2e7);
});

test('원금 잔액 한도', () => {
  const r = C.repay({ sal: 60000000, b2: 0, b8: 0, thr: 18980000, bal: 500000, vol: 0 });
  assert.strictEqual(r.mand, 500000);
  assert.strictEqual(r.capped, true);
});

test('1차 절반, 2차 나머지, 낸 돈은 1차부터', () => {
  const r = C.repay({ sal: 60000000, b2: 0, b8: 0, thr: 18980000, bal: 1000001, vol: 600000 });
  assert.deepStrictEqual(r.inst.map(i => i.amt), [500001, 500000]);
  assert.strictEqual(r.inst[0].left, 0);
  assert.strictEqual(r.inst[1].paid, 99999);
  assert.strictEqual(r.rem, 400001);
  assert.strictEqual(r.toPay, 400001);
});

test('소득 없음: 낼 것 없음', () => {
  const r = C.repay({ sal: 0, b2: 0, b8: 0, thr: 20560000, bal: 0, vol: 0 });
  assert.strictEqual(r.mand, 0);
  assert.deepStrictEqual(r.inst.map(i => i.amt), [0, 0]);
});

test('parseDate', () => {
  for (const s of ['20261201', '261201', '26/12/1', '2026.12.1', '2026-12-01']) assert.strictEqual(C.parseDate(s), '2026-12-01');
  assert.strictEqual(C.parseDate('2026-02-30'), null);
  assert.strictEqual(C.parseDate('abc'), null);
});

test('mergeThresholds: official 이 estimate 를 이김 (순서 상관없이)', () => {
  const a = C.mergeThresholds({ official: { 2026: 1 } }, { estimate: { 2027: 2 } }, { official: { 2027: 3 } });
  const b = C.mergeThresholds({ official: { 2027: 3 } }, { estimate: { 2027: 2 } });
  for (const m of [a, b]) {
    assert.strictEqual(m.official[2027], 3);
    assert.strictEqual(m.estimate[2027], undefined);
  }
  assert.strictEqual(a.official[2026], 1);
  // 깨진 값(null, 형식 다름)은 무시
  assert.deepStrictEqual(C.mergeThresholds(null, 'x', { official: { 2026: 5 } }).official, { 2026: 5 });
});

test('thresholdFor', () => {
  const t = { official: { 2025: 18980000, 2026: 20560000 }, estimate: { 2027: 22290000 } };
  assert.deepStrictEqual(C.thresholdFor('2026', t), { value: 20560000, kind: 'official' });
  assert.deepStrictEqual(C.thresholdFor('2027', t), { value: 22290000, kind: 'estimate' });
  assert.deepStrictEqual(C.thresholdFor('2028', t, '23,000,000'), { value: 23000000, kind: 'temp' });
  assert.deepStrictEqual(C.thresholdFor('2028', t), { value: 20560000, kind: 'temp' });
  const t2 = { official: { 2026: 20560000, 2027: 22300000 }, estimate: {} };
  assert.deepStrictEqual(C.thresholdFor('2028', t2, '23,000,000'), { value: 22300000, kind: 'temp' });
});

test('thresholds.json 두 개가 같고 2026 고시값이 맞음', () => {
  const read = p => JSON.parse(fs.readFileSync(path.join(__dirname, '..', p), 'utf8'));
  const top = read('thresholds.json');
  assert.deepStrictEqual(read('www/thresholds.json'), top);
  assert.strictEqual(C.mergeThresholds(top).official[2026], 20560000);
});
