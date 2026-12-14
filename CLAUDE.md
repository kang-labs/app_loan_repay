# 학자금 상환 (loan-repay)

학자금 의무상환액 계산기. 웹 파일 하나(`www/index.html`)를 두 곳에서 쓴다.
- 안드로이드 앱(Capacitor): 데이터는 폰 안(localStorage). `apk.bat` → `releases/loan-repay-<버전>.apk`
- Windows exe (`node build.js` → `dist/LoanRepay.exe`): 데이터는 `%APPDATA%\LoanRepay\data.json`. 화면 요구사항은 `SPEC.md`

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
급여·상여금은 처음에 가려져 있다. 안드로이드 앱에서 보이게 하려면 `AuthPlugin.java`(지문·얼굴, 없으면 화면 잠금)로 본인 확인. 앱을 벗어나면 다시 가림. PC는 확인 없음.

## 상환기준소득 표
`www/index.html`의 `THR`(교육부 고시값, 고정)과 `THR_EST`(고시 전 예상값). 정식 고시가 나오면 그 연도를 THR_EST에서 THR로 옮기고 버전을 올린다.
