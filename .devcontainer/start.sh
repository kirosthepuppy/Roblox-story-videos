#!/usr/bin/env bash
# Starts the studio in the background each time the Codespace wakes up.
cd "$(dirname "$0")/.."
mkdir -p data
setsid nohup npm start > data/server.log 2>&1 < /dev/null &
