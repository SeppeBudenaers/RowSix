@echo off
title RowSix
cd /d "%~dp0"
where py >nul 2>nul && (py -3 server.py --open) || (python server.py --open)
pause
