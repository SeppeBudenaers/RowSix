@echo off
title RowSix subtitles
cd /d "%~dp0"
echo RowSix finds subtitles on OpenSubtitles.com. That needs a free key, once:
echo.
echo   1. Make a free account:  https://www.opensubtitles.com/en/users/sign_up
echo   2. Make a consumer:      https://www.opensubtitles.com/en/consumers
echo      Name it RowSix and copy its API key.
echo.
set "key="
set /p "key=Paste the key here and press Enter: "
if not defined key exit /b
>"opensubtitles-key.txt" echo(%key%
echo.
echo Done. RowSix uses it from the next film on, without a restart.
pause
