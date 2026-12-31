#!/bin/sh
# Restores a backup into a new database, so that it can never damage the one in use.
#   deploy/restore.sh <file>            tests the file, and deletes the test copy
#   deploy/restore.sh <file> --replace  puts it in use, and keeps the old database
set -eu
if [ $# -eq 0 ] || [ ! -f "$1" ] || [ "${2:---replace}" != --replace ]; then
  echo 'Use: deploy/restore.sh <file> [--replace]' >&2
  exit 1
fi
file=$(realpath "$1")
cd "$(dirname "$0")"

time=$(date -u +%Y%m%d_%H%M%S)
restored="estock_restored_$time"
sql() {
  docker compose exec -T database psql -U estock -v ON_ERROR_STOP=1 -qtA -d "$@" < /dev/null
}

sql postgres -c "CREATE DATABASE $restored"
docker compose exec -T database \
  pg_restore -U estock -d "$restored" --no-owner --single-transaction < "$file"
sql "$restored" -c "SELECT 'The backup holds ' || (SELECT count(*) FROM companies) || ' companies, '
  || (SELECT count(*) FROM products) || ' products and '
  || (SELECT count(*) FROM stock_movements) || ' stock movements.'"

if [ "${2:-}" = --replace ]; then
  docker compose stop api
  sql postgres -c BEGIN \
    -c "ALTER DATABASE estock RENAME TO estock_before_$time" \
    -c "ALTER DATABASE $restored RENAME TO estock" \
    -c COMMIT
  # An older backup may need newer migrations.
  docker compose up -d --wait
  echo "The backup is in use. The old database is kept as estock_before_$time."
else
  sql postgres -c "DROP DATABASE $restored"
  echo 'The backup works. The app still uses its own database.'
fi
