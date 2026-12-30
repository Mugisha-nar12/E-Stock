#!/bin/sh
# Saves the database to deploy/backups, and deletes backups older than 14 days.
set -eu
cd "$(dirname "$0")"
umask 077
mkdir -p backups

file="backups/e-stock-$(date -u +%Y%m%d_%H%M%S).dump"
docker compose exec -T database pg_dump --format=custom -U estock estock > "$file.unfinished"
# The final name appears only when the file is complete and readable.
docker compose exec -T database pg_restore --list < "$file.unfinished" > /dev/null
mv "$file.unfinished" "$file"
find backups -name 'e-stock-*.dump' -mtime +14 -delete
echo "Saved deploy/$file."
