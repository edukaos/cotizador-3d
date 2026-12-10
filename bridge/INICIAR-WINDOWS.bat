@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 goto via_python
py -3 -c "import sys; sys.exit(sys.version_info < (3,10))"
if errorlevel 1 goto via_python
py -3 puente.py
goto done
:via_python
where python >nul 2>nul
if errorlevel 1 goto missing
python -c "import sys; sys.exit(sys.version_info < (3,10))"
if errorlevel 1 goto missing
python puente.py
goto done
:missing
echo Instala Python 3.10 o posterior desde https://www.python.org/downloads/windows/
:done
pause
