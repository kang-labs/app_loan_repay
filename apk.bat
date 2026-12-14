@echo off
rem 폰 설치·업데이트용 APK 만들기 → releases\loan-repay-<버전>.apk (버전 = package.json)
rem 폰 앱은 GitHub main 의 이 파일로 업데이트한다. 커밋·push 해서 main 에 합쳐야 폰에 업데이트가 뜬다
chcp 65001 >nul
cd /d "%~dp0"
for /f %%v in ('node -p "require(`./package.json`).version"') do set VER=%%v
call npx cap sync android || goto fail
call android\gradlew.bat -p android assembleRelease || goto fail
if not exist releases mkdir releases
del /q releases\*.apk 2>nul
copy /y android\app\build\outputs\apk\release\app-release.apk releases\loan-repay-%VER%.apk >nul || goto fail
echo.
echo 완료: %~dp0releases\loan-repay-%VER%.apk
pause
exit /b 0
:fail
echo.
echo 실패. 위 오류를 Claude에게 보여 주세요.
pause
exit /b 1
