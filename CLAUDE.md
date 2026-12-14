# 학자금 상환 (loan-repay)

학자금 의무상환액 계산기 안드로이드 앱(Capacitor, 한국어만). 화면 `www/index.html`, 계산 `www/calc.js`, 고시값 `www/thresholds.json`.
데이터는 폰 안(localStorage). `apk.bat` → `releases/loan-repay-<버전>.apk`. 화면 요구사항은 `SPEC.md`, 설계는 `docs/superpowers/specs/`.
계산을 고치면 `npm test`(node --test, `test/calc.test.js`)를 돌린다.

## 서명 키
`..\..\secrets\loan-repay\` (loan-repay.jks + keystore.properties). 같은 키여야 폰의 앱 위에 덮어 설치된다. 잃어버리면 앱을 지우고 새로 깔아야 함(폰 데이터도 사라짐).

## 앱 업데이트 (Play 스토어 없이)
앱은 켤 때마다(그리고 설정 > 업데이트 확인) 공개 저장소 main 의 `package.json` 버전을 읽어 더 높으면 업데이트 창을 띄운다.
업데이트를 누르면 `ApkUpdaterPlugin.java` 가 main 의 `releases/loan-repay-<버전>.apk` 를 받아 설치 화면을 연다.
→ 저장소는 공개여야 하고, main 의 package.json 버전과 releases/ 의 APK 버전이 같아야 한다.

출시 순서
1. 작업 브랜치에서 `package.json` version 올림 (버그 수정 z, 새 기능 y, 크게 바뀌면 x)
2. 사용자가 `apk.bat` 클릭 → `releases/loan-repay-<버전>.apk` (이전 APK 는 지워짐)
3. 버전 변경 + APK 커밋 → "배포준비"로 main 에 합쳐 push. 그때부터 폰에 업데이트가 뜬다

## 금액 가리기
급여·상여금은 처음에 가려져 있다. 안드로이드 앱에서 보이게 하려면 `AuthPlugin.java`(지문·얼굴, 없으면 화면 잠금)로 본인 확인. 앱을 벗어나면 다시 가림.

## 상환기준소득 (thresholds.json)
`official`(교육부 고시값, 고정)과 `estimate`(고시 전 예상값), 원 단위 숫자. 앱은 앱에 든 `www/thresholds.json` + 캐시 + 공개 저장소 main 의 맨 위 `thresholds.json`을 연도별로 합친다(같은 해는 official 우선).
정식 고시가 나오면: 맨 위 `thresholds.json`에서 그 연도를 estimate → official로 옮겨 main 에 push. 앱 재설치 없이 다음 실행부터 반영. `www/thresholds.json`도 같게 맞춰 두고 다음 출시 때 같이 나간다(`npm test`가 두 파일이 같은지 검사).
