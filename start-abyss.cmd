@echo off
setlocal
set "MINGW=%LOCALAPPDATA%\Tools\mingw64\bin"
if not exist "%MINGW%\g++.exe" (
  echo Portable g++ not found: %MINGW%\g++.exe
  echo Run the setup notes in README.md first.
  pause
  exit /b 1
)
set "PATH=%MINGW%;%PATH%"
set "CXX=%MINGW%\g++.exe"
node "%~dp0serve.mjs"
