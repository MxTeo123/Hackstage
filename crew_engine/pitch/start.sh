#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
export PORT=4181 PITCH=1 DB_FILE="${DB_FILE:-data/pitch.sqlite}"
export PUBLIC_URL="${PUBLIC_URL:-http://$(node -p "require('os').networkInterfaces().en0.find(i=>i.family==='IPv4').address"):$PORT}"
export ADMIN_PIN="${ADMIN_PIN:-$(node -p "require('crypto').randomBytes(12).toString('hex')")}"
echo "$PUBLIC_URL/live"
node server/index.js
