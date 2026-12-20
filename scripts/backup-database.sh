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
BACKUP_ENCRYPTION_KEY_FILE="${BACKUP_ENCRYPTION_KEY_FILE:-}"

if [[ -z "$DB_USERNAME" ]]; then
  echo "DB_USERNAME is required" >&2
  exit 2
fi
if [[ -z "$BACKUP_ENCRYPTION_KEY_FILE" || ! -r "$BACKUP_ENCRYPTION_KEY_FILE" ]]; then
  echo "BACKUP_ENCRYPTION_KEY_FILE must point to a readable secret key file outside the web root" >&2
  exit 2
fi
if ! command -v gpg >/dev/null 2>&1; then
  echo "gpg is required to produce authenticated encrypted backups" >&2
  exit 2
fi

mkdir -p "$BACKUP_DIR"
chmod 750 "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
PLAIN_FILE="$(mktemp "${BACKUP_DIR}/.dhanis_pro_${STAMP}.XXXXXX.sql.gz")"
FILE="${BACKUP_DIR}/dhanis_pro_${STAMP}.sql.gz.gpg"
TEMP_FILE="${FILE}.tmp"
CHECKSUM_FILE="${FILE}.sha256"
TEMP_CHECKSUM_FILE="${CHECKSUM_FILE}.tmp"
trap 'rm -f "$PLAIN_FILE" "$TEMP_FILE" "$TEMP_CHECKSUM_FILE"' EXIT

MYSQL_PWD="$DB_PASSWORD" mysqldump \
  --host="$DB_HOST" \
  --port="$DB_PORT" \
  --user="$DB_USERNAME" \
  --single-transaction \
  --routines \
  --triggers \
  "$DB_DATABASE" | gzip -9 > "$PLAIN_FILE"

gpg --batch --quiet --yes --pinentry-mode loopback \
  --passphrase-file "$BACKUP_ENCRYPTION_KEY_FILE" \
  --symmetric --cipher-algo AES256 \
  --output "$TEMP_FILE" "$PLAIN_FILE"
mv "$TEMP_FILE" "$FILE"
chmod 600 "$FILE"
sha256sum "$FILE" > "$TEMP_CHECKSUM_FILE"
chmod 600 "$TEMP_CHECKSUM_FILE"
mv "$TEMP_CHECKSUM_FILE" "$CHECKSUM_FILE"
find "$BACKUP_DIR" -type f -name 'dhanis_pro_*.sql.gz.gpg' -mtime "+${RETENTION_DAYS}" -delete
find "$BACKUP_DIR" -type f -name 'dhanis_pro_*.sql.gz.gpg.sha256' -mtime "+${RETENTION_DAYS}" -delete

echo "$FILE"
