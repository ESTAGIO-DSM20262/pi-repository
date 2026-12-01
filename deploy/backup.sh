#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

KEEP_DAYS="${KEEP_DAYS:-14}"
BACKUP_DIR="$(pwd)/backups"
STAMP="$(date +%Y%m%d-%H%M)"

umask 077
mkdir -p "$BACKUP_DIR"

db_file="$BACKUP_DIR/db-$STAMP.dump"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$db_file.partial"
mv "$db_file.partial" "$db_file"

uploads_file="$BACKUP_DIR/uploads-$STAMP.tar.gz"
docker run --rm -v acervo_uploads:/data:ro alpine:3 tar -czf - -C /data . > "$uploads_file.partial"
mv "$uploads_file.partial" "$uploads_file"

find "$BACKUP_DIR" -type f \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime "+$KEEP_DAYS" -delete
find "$BACKUP_DIR" -type f -name '*.partial' -delete

echo "==> Backup $STAMP: $(du -h "$db_file" | cut -f1) db, $(du -h "$uploads_file" | cut -f1) uploads"
df -h / | tail -n1
