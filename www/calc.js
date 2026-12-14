// 학자금 의무상환액 계산 (화면 없음). index.html 과 test/calc.test.js 가 같이 씀
const LoanCalc = (() => {
  const RATE = 0.2; // 상환율 20% 고정

  // 근로소득공제 (소득세법 47조, 한도 2천만원)
  function earnedIncomeDeduction(g) {
    let d;
    if (g <= 5e6) d = g * 0.7;
    else if (g <= 15e6) d = 3.5e6 + (g - 5e6) * 0.4;
    else if (g <= 45e6) d = 7.5e6 + (g - 15e6) * 0.15;
    else if (g <= 1e8) d = 12e6 + (g - 45e6) * 0.05;
    else d = 14.75e6 + (g - 1e8) * 0.02;
    return Math.min(d, 2e7);
  }

  // 소득·기준소득·원금 잔액·낸 금액 → 의무상환액과 1차(절반)·2차(나머지)
  function repay({ sal, b2, b8, thr, bal, vol }) {
    const gross = sal + b2 + b8;
    const ded = earnedIncomeDeduction(gross);
    const inc = gross - ded;
    const calcMand = Math.max(0, (inc - thr) * RATE);
    const capped = bal > 0 && bal < calcMand; // 원금보다 많이 낼 필요 없음
    const mand = capped ? bal : calcMand;
    const total = Math.round(mand), h1 = Math.round(total / 2);
    const inst = [[h1, Math.min(vol, h1)], [total - h1, Math.min(Math.max(0, vol - h1), total - h1)]]
      .map(([amt, paid]) => ({ amt, paid, left: amt - paid }));
    return { gross, ded, inc, calcMand, mand, capped, inst, toPay: Math.max(0, total - vol), rem: mand - vol };
  }

  const pad = n => String(n).padStart(2, '0');
  const ymd = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`; // 로컬 날짜
  // 적은 날짜를 YYYY-MM-DD로: 20261201, 261201, 26/12/1, 2026.12.1 등. 없는 날짜면 null
  function parseDate(s) {
    const p = s.trim().split(/\D+/).filter(Boolean);
    let y, m, d;
    if (p.length === 1 && p[0].length === 8) [y, m, d] = [p[0].slice(0, 4), p[0].slice(4, 6), p[0].slice(6)];
    else if (p.length === 1 && p[0].length === 6) [y, m, d] = [p[0].slice(0, 2), p[0].slice(2, 4), p[0].slice(4)];
    else if (p.length === 3) [y, m, d] = p;
    else return null;
    y = +y < 100 ? 2000 + +y : +y; m = +m; d = +d;
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? ymd(dt) : null;
  }

  // 고시값 표 합치기 (앱 기본 → 캐시 → GitHub). 같은 연도는 어느 표든 official 이 estimate 를 이김
  function mergeThresholds(...tables) {
    const official = {}, estimate = {};
    for (const t of tables) {
      if (!t || typeof t !== 'object') continue;
      Object.assign(official, t.official);
      Object.assign(estimate, t.estimate);
    }
    for (const y in official) delete estimate[y];
    return { official, estimate };
  }

  // 그 해 기준소득: 고시값 → 예상값 → 전년 고시값 → 전년 저장값 → 가장 최근 고시값
  function thresholdFor(year, table, prevThr) {
    if (table.official[year]) return { value: table.official[year], kind: 'official' };
    if (table.estimate[year]) return { value: table.estimate[year], kind: 'estimate' };
    const prev = table.official[year - 1] || parseFloat(String(prevThr ?? '').replace(/,/g, ''))
      || table.official[Math.max(...Object.keys(table.official).map(Number))] || 0;
    return { value: prev, kind: 'temp' };
  }

  return { RATE, earnedIncomeDeduction, repay, ymd, parseDate, mergeThresholds, thresholdFor };
})();
if (typeof module !== 'undefined') module.exports = LoanCalc;
