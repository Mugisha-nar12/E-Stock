#!/bin/sh
# Installs the newest version of main: saves a backup, builds, updates the database and restarts.
set -eu
cd "$(dirname "$0")"
./backup.sh
git pull --ff-only
docker compose build --pull
docker compose up -d --wait
# Removes the parts of older versions.
docker image prune -f > /dev/null
docker builder prune -f --filter until=168h > /dev/null
echo 'E-Stock is up to date.'
