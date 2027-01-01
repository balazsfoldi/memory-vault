# Encrypted SQLite recovery

Use a private directory on a separate mounted disk supporting hard links and writable by UID 1000. Place a random 32-byte binary key outside Git using `(umask 077; set -C; openssl rand 32 > "$HOME/vault-key")`. Ensure container user 1000 can read it. Keep an independent protected copy of the key and configuration. Losing the key loses access to backups.

After rebuilding the Pi images, schedule this example daily via crontab, adapting paths and IP. Monitor exit codes, available space and snapshot age. Retention and off-host replication are operator managed.

```
0 3 * * * VAULT_IP=192.168.0.51 BACKUP_PATH=/mnt/private BACKUP_KEY_FILE=$HOME/vault-key bash $HOME/memory-vault/scripts/daily.sh
```

With Node 24 run `BACKUP_KEY_FILE=$HOME/vault-key node scripts/backup.ts restore /mnt/private/FILE.enc recovery/vault.sqlite` into an empty local directory. Existing targets are refused. Sessions are cleared. Use an isolated instance with DATABASE_PATH pointing at the restored file. Check login, counts and sample entries before any cutover. Retain the old volume for rollback. Schema 005 snapshots include referenced originals and thumbnails from the adjacent media directory. Reserve temporary space for the full archive on the database volume. Restore into an empty directory only. Discard failed staging directories before retrying. Keep configuration and TLS keys separately protected. Never store the key alongside backups.
