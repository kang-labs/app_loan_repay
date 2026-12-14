@echo off
rem 폰 설치용 APK 만들기 → release\loan-repay.apk
chcp 65001 >nul
cd /d "%~dp0"
call npx cap sync android || goto fail
call android\gradlew.bat -p android assembleRelease || goto fail
if not exist release mkdir release
copy /y android\app\build\outputs\apk\release\app-release.apk release\loan-repay.apk >nul || goto fail
echo.
echo 완료: %~dp0release\loan-repay.apk
pause
exit /b 0
:fail
echo.
echo 실패. 위 오류를 Claude에게 보여 주세요.
pause
exit /b 1
