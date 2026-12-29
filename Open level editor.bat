@echo off
title RowSix level editor
cd /d "%~dp0"
where py >nul 2>nul && (py -3 server.py --port 6068 --edit) || (python server.py --port 6068 --edit)
pause
