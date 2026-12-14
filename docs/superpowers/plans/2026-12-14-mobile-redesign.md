# 학자금 상환 앱 모바일 재설계 구현 계획

> 실행: superpowers:executing-plans (메인이 직접). 단계는 `- [ ]` 체크박스.

**목표:** PC·영어를 걷어 내고, 고시값을 데이터 파일로, 계산을 `calc.js`+테스트로 떼고, 폰 화면(구성 A + 색 3)으로 다시 짠다.

**구조:** `www/calc.js`(DOM 없는 순수 함수, 브라우저 전역 `LoanCalc` + Node `module.exports`)를 `index.html`과 `node --test`가 같이 쓴다. 고시값은 `www/thresholds.json`(앱 기본) + localStorage 캐시 + GitHub main `thresholds.json`을 연도별로 합친다. 화면은 한 화면 스크롤 카드.

**기술:** Capacitor 8 안드로이드, 번들러 없는 HTML/JS, Node 내장 `node --test`.

**설계:** `docs/superpowers/specs/2026-12-14-mobile-redesign-design.md`

## 공통 제약
- 저장 키 `loan-repay`, 저장 구조·필드 이름 그대로 (`thr`는 콤마 문자열). `lang`은 읽고 무시.
- 앱 주소 `https://localhost`, 패키지 `kr.biblekang.loanrepay`, 서명 키 그대로.
- 상환율 20% 고정. 계산 결과는 지금 코드와 같아야 함.
- 화면 문구 한국어만, "·" 구분자 금지(기존 문구의 "·"도 레이아웃으로 나눔), 아이콘은 SVG.
- 색은 상태에만: 초록 = 다 냄/충분, 주황 = 남음/주의. 글자 4.5:1, 아이콘·밑줄 3:1 (라이트·다크 실제 측정).
- 터치 영역 44px 이상. 수정은 scratchpad `replace.js`로 (Edit 도구 막힘).
- 빌드: `npm test` 통과 + 미리보기 확인. APK는 사용자가 `apk.bat`.

## 놓치기 쉬운 경우 (각 작업의 테스트에 넣음)
1. 오래된 캐시(2027 estimate만)와 새 기본값(2027 official)이 섞임 → official이 이김 (작업 1 `mergeThresholds` 테스트)
2. 인터넷 없음 / GitHub 404 / 깨진 JSON → 기본값+캐시로 조용히 동작 (작업 2 미리보기 확인: fetch 실패 강제)
3. 직접 고친 해(`thrSet`)에 official이 생김 → official 표시, 읽기 전용 (작업 1 `thresholdFor` 테스트)
4. 기존 사용자 데이터(1.1.x 형식, `lang:'en'` 포함)를 그대로 넣고 열기 → 같은 의무상환액, 한국어 화면 (작업 3 미리보기 확인)
5. 고시도 예상도 없는 해, 전년도 데이터도 없음 → 가장 최근 official 값 임시 (작업 1 테스트)

---

### 작업 1: calc.js + 테스트

**파일:** 만들기 `www/calc.js`, `test/calc.test.js`. 고치기 `package.json` (`"test": "node --test"`).

**만드는 것 (`LoanCalc`):**
- `earnedIncomeDeduction(gross: number): number` — 지금 코드 그대로 옮김
- `RATE = 0.2`
- `repay({ sal, b2, b8, thr, bal, vol }: 숫자들) → { gross, ded, inc, calcMand, mand, capped, inst: [{amt, paid, left}, {amt, paid, left}], toPay, rem }` — 지금 `calc()`의 숫자 부분 그대로 (1차 = round(total/2), 낸 돈은 1차부터 채움, `capped` = bal>0 && bal<calcMand)
- `parseDate(s: string): string|null` — 지금 코드 그대로 (`ymd` 포함)
- `mergeThresholds(...tables): { official: {연도: 숫자}, estimate: {연도: 숫자} }` — 뒤의 표가 앞을 덮되, 같은 연도에 어느 표든 official이 있으면 그 연도 estimate는 버림
- `thresholdFor(year: string, table, prevThr?: string) → { value: number, kind: 'official'|'estimate'|'temp' }` — official → estimate → 전년 official → `prevThr`(전년 저장값) → 가장 최근 official, 앞 둘이 아니면 `temp`
- 파일 끝: `if (typeof module !== 'undefined') module.exports = LoanCalc;`

- [ ] **1-1 테스트 먼저** (`test/calc.test.js`, `const C = require('../www/calc.js')`):
  - SPEC 예: `repay({sal:34340000,b2:3422930,b8:2146260,thr:18980000,bal:0,vol:0}).mand` 반올림 = `1938562`
  - 고시 총급여 → 소득금액 (오차 10,000 이내): 2025 `28510000 - ded ≈ 18980000`, 2026 `30370000 → 20560000`, 2027 `32400000 → 22290000`
  - 공제 한도: `earnedIncomeDeduction(1e9) === 2e7`
  - 원금 한도: `bal:500000` → `mand 500000, capped true`
  - 나누기: 소득 큼 + `bal:1000001`(한도로 mand 1,000,001) → inst 500,001 / 500,000, `vol:600000` → inst[0].left 0, inst[1].paid 99,999, rem 400,001
  - `parseDate`: `'20261201'`, `'261201'`, `'26/12/1'`, `'2026.12.1'` → `'2026-12-01'`; `'2026-02-30'` → `null`
  - `mergeThresholds({official:{2026:1}}, {estimate:{2027:2}}, {official:{2027:3}})` → 2027 official 3, estimate 없음; 순서를 바꿔 (official 먼저, estimate 나중) 도 official 3
  - `thresholdFor`: official 해 → kind official; estimate 해 → estimate; 둘 다 없는 2028 + prevThr `'23,000,000'` → 23000000 temp; prevThr 없음 → 전년(2027) official이 있으면 그 값, 없으면 가장 최근 official(2026)
- [ ] **1-2** `npm test` → 실패 (파일 없음)
- [ ] **1-3** `www/calc.js` 작성
- [ ] **1-4** `npm test` → 전부 통과
- [ ] **1-5** 커밋 `계산을 calc.js로 분리하고 테스트 추가`

### 작업 2: 고시값 파일

**파일:** 만들기 `thresholds.json`(저장소 맨 위), `www/thresholds.json` (같은 내용: `{"official":{"2024":17520000,"2025":18980000,"2026":20560000},"estimate":{"2027":22290000}}`). 고치기 `www/index.html`.

- [ ] **2-1** 테스트 추가: 두 `thresholds.json`이 같은 내용이고 `mergeThresholds`를 통과한 결과가 2026 official 20560000 (`test/calc.test.js`)
- [ ] **2-2** `index.html`: `THR`/`THR_EST` 상수 삭제. 시작할 때 `fetch('thresholds.json')`(앱 기본) + `localStorage['loan-repay-thr']` → 합쳐서 `table`. 그다음 GitHub `https://raw.githubusercontent.com/kang-labs/app_loan_repay/main/thresholds.json`(no-store) 받으면 캐시에 저장하고 다시 합쳐 지금 연도 `show()`. 실패는 조용히.
- [ ] **2-3** `show()`/`calc()`의 기준소득 부분을 `thresholdFor` 결과로: official → 값 고정·readOnly·"N년 고시값"; 사용자 값(`thrSet`, official 아님) → 그대로·"직접 넣은 값"; estimate/temp → 값 채움·해당 안내. 저장은 콤마 문자열.
- [ ] **2-4** 미리보기: 2026 → 20,560,000 고정; 2027 → 22,290,000 예상; GitHub fetch 실패 강제(오프라인) 시에도 같음; 캐시에 2027 estimate만 넣고 기본값에 official 넣어 보면 official
- [ ] **2-5** 커밋 `상환기준소득을 thresholds.json으로, 앱을 다시 깔지 않아도 고시값 반영`

### 작업 3: PC·영어 제거, calc.js 사용

**파일:** 지우기 `main.js`, `build.js`, `make-icon.js`, `icon.ico`. 고치기 `package.json`(`main`, PC 스크립트, `resedit` 등 PC 의존성 제거 → `npm install`), `www/index.html`.

- [ ] **3-1** `index.html`: `LOCAL`/`/ping`/`/data`/창 크기 코드 삭제 → 저장·불러오기·지우기는 localStorage만. `TEXT.en`, `#lang` 버튼, `data.lang`, `t()`는 `TEXT` 한국어 객체 직접 사용. `<script src="calc.js">`, `calc()`는 `LoanCalc.repay` 결과로 화면만 채움. 함수 사본(`earnedIncomeDeduction`, `parseDate`) 삭제.
- [ ] **3-2** 문구의 "·" 정리: `inst1`/`inst2` → "1차" + 작은 글씨 "절반", `cap`, `depSum`, `clearMsg` 등 레이아웃으로 나눔.
- [ ] **3-3** `npm test` 통과, `grep -n "LOCAL\|/data\|TEXT.en\|lang" www/index.html` → 남은 것 없음(`<html lang="ko">` 제외)
- [ ] **3-4** 미리보기: 1.1.x 형식 데이터(`lang:'en'`, 2026 SPEC 예 + 납부 600,000) 넣고 열기 → 의무상환액·남은 금액이 작업 전과 같음, 한국어
- [ ] **3-5** 커밋 `PC 버전과 영어 제거`

### 작업 4: 모바일 화면 (구성 A + 색 3)

**파일:** `www/index.html`

- 맨 위 바: 연도 버튼 `2026년 소득 ▾` + 아래 작은 글씨 `2027년에 납부`, 목록 끝 `+ 새 연도`; 오른쪽 눈·설정 (아이콘 2개). 제목 h1·언어·테마 버튼 없앰. 상태(저장됨/저장 실패+다시 시도)는 바 아래 한 줄.
- 순서: 결과 카드 → 납부 일정 → 소득 → 준비금 → 납부 기록. 각 덩어리는 카드(흰 바탕, 둥근 모서리, 옅은 테두리). 2단 그리드·`@media` 폰 분기 삭제 (폰 한 가지). 넓은 화면은 가운데 최대 520px.
- 결과 카드: 진한 남색 바탕, 의무상환액 큰 숫자, 낸/남은 금액, 진행 막대, 계산 과정 보기. 빈 상태 안내는 이 카드 자리.
- 설정 창: 버전, 업데이트 확인, 다크 모드 스위치, 모든 데이터 지우기(주황, 확인 창). 설정 버튼은 웹 미리보기에서도 보이게(업데이트 줄만 앱에서).
- 색 토큰 (라이트): `--bg:#f5f5f4 --card:#fff --line:#e7e5e4 --ink:#1c1917 --mute:#6b6560 --accent:#1f3550 --ok:#2e7443 --warn:#b4531d`, 결과 카드 `--hero:#1f3550 --hero-ink:#fff --hero-mute:#b9c6d6 --hero-warn:#ffb48a --hero-track:#3d5878 --hero-fill:#9cc3ff`, 다 냄 채움은 측정해서 3:1 넘는 초록. 다크는 같은 이름으로.
- [ ] **4-1** 마크업·CSS 다시 짬 (기존 기능 id 유지: 달력, 작년 금액 표시, 금액 가리기, 날짜 검사, 업데이트 창)
- [ ] **4-2** 미리보기 375px: 가로 넘침 없음, 모든 버튼 44px, 라이트·다크 대비 측정 (모든 글자·아이콘 쌍) 통과, 새 연도·작년 금액·달력·납부 추가/삭제·지우기 확인 창 동작
- [ ] **4-3** `npm test` 통과, 커밋 `모바일 화면으로 재구성: 한 화면 카드, 결과 카드 남색`

### 작업 5: 문서·버전

- [ ] **5-1** `package.json` 1.2.0. `CLAUDE.md`·`SPEC.md`: PC·영어 삭제, 고시값 갱신 방법(맨 위 `thresholds.json` 고치고 main push, 출시 때 `www/` 쪽도 맞춤), `npm test`.
- [ ] **5-2** `npm test` 통과, 커밋 `1.2.0: 문서 정리`, 브랜치 push
- [ ] **5-3** 사용자: `apk.bat` → 성공하면 `releases/` APK 커밋·push. 이후 폰 확인 → 배포준비.
