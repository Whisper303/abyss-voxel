#!/usr/bin/env bash
# Start the ABYSS server with the portable MinGW-w64 toolchain installed in
# %LOCALAPPDATA%\Tools\mingw64. No changes to the system PATH are made.
set -e
MINGW="$HOME/AppData/Local/Tools/mingw64/bin"
if [ ! -x "$MINGW/g++.exe" ]; then
  echo "Portable g++ not found: $MINGW/g++.exe" >&2
  exit 1
fi
export PATH="$MINGW:$PATH"
export CXX="$(cygpath -w "$MINGW/g++.exe")"
exec node "$(dirname "$0")/serve.mjs"
