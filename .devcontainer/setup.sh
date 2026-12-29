#!/usr/bin/env bash
# One-time Codespace setup: system libraries, packages and the render browser.
set -e
cd "$(dirname "$0")/.."
sudo apt-get update
sudo apt-get install -y --no-install-recommends ffmpeg libnss3 libatk1.0-0 libatk-bridge2.0-0 libxcomposite1 libxdamage1 \
  libxrandr2 libgbm1 libasound2 libxkbcommon0 libcups2 libpango-1.0-0 libcairo2 libdbus-1-3 libxfixes3 fonts-noto-color-emoji
npm install
npx remotion browser ensure
