@echo off
title RowSix, open to friends
cd /d "%~dp0"
echo Windows may ask whether Python can use the network. Allow it for private networks.
where py >nul 2>nul && (py -3 server.py --lan --open) || (python server.py --lan --open)
pause
