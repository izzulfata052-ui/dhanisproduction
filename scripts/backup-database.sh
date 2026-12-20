#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-${ROOT_DIR}/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_DATABASE="${DB_DATABASE:-dhanis_pro}"
DB_USERNAME="${DB_USERNAME:-}"
DB_PASSWORD="${DB_PASSWORD:-}"

if [[ -z "$DB_USERNAME" ]]; then
  echo "DB_USERNAME is required" >&2
  exit 2
fi

mkdir -p "$BACKUP_DIR"
chmod 750 "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="${BACKUP_DIR}/dhanis_pro_${STAMP}.sql.gz"

MYSQL_PWD="$DB_PASSWORD" mysqldump \
  --host="$DB_HOST" \
  --port="$DB_PORT" \
  --user="$DB_USERNAME" \
  --single-transaction \
  --routines \
  --triggers \
  --set-gtid-purged=OFF \
  "$DB_DATABASE" | gzip -9 > "$FILE"

chmod 600 "$FILE"
sha256sum "$FILE" > "${FILE}.sha256"
find "$BACKUP_DIR" -type f -name 'dhanis_pro_*.sql.gz' -mtime "+${RETENTION_DAYS}" -delete
find "$BACKUP_DIR" -type f -name 'dhanis_pro_*.sql.gz.sha256' -mtime "+${RETENTION_DAYS}" -delete

echo "$FILE"
