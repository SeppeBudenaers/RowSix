@echo off
title RowSix, open online
cd /d "%~dp0"
echo Getting a public link. Keep this window open while you watch together.
where py >nul 2>nul && (py -3 server.py --online --open) || (python server.py --online --open)
pause
