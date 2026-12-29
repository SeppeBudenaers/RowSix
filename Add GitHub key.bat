@echo off
title RowSix reports
cd /d "%~dp0"
echo Bugs and ideas from the tablet become issues on GitHub. That needs a key, once.
echo Your browser opens the page to make one. The name and the permission are filled in.
echo.
echo   1. At "Repository access" choose "Only select repositories", then RowSix.
echo   2. At "Permissions" there should be "Issues: Read and write", and nothing else
echo      but "Metadata: Read-only".
echo   3. Press "Generate token" and copy it. It works for a year.
echo.
start "" "https://github.com/settings/personal-access-tokens/new?name=RowSix+tablet&description=Bugs+and+ideas+from+the+tablet&expires_in=366&issues=write"
set "key="
set /p "key=Paste the key here and press Enter: "
if not defined key exit /b
>"github-key.txt" echo(%key%
echo.
echo Done. Reports that were waiting go out within a minute, without a restart.
echo Keep github-key.txt to yourself.
pause
