@echo off
cd /d "%~dp0"
echo This downloads libtorrent 2.1.3 (about 5 MB, from pypi.org) into tools\torrent, so RowSix can play magnet links.
python -m pip install --only-binary :all: --no-deps --upgrade --target tools\torrent libtorrent==2.1.3
if errorlevel 1 (echo That did not work.) else (echo Done. Magnet links work now, no restart needed.)
echo.
pause
