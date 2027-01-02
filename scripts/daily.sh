#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
: "${VAULT_IP:?}" "${BACKUP_PATH:?}" "${BACKUP_KEY_FILE:?}"
test -d "$BACKUP_PATH"
test -f "$BACKUP_KEY_FILE"
exec 9>"$BACKUP_PATH/.lock"
flock -n 9
docker compose -p memory-vault-pi -f infra/compose.yaml -f infra/pi.yaml run --rm --no-deps -T \
 -v "$BACKUP_PATH:/backup" -v "$BACKUP_KEY_FILE:/run/secrets/vault-key:ro" api \
 node scripts/backup.ts backup data/vault.sqlite "/backup/$(date -u +%FT%H%M%SZ).enc"
