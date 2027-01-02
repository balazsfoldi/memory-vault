# Encrypted SQLite recovery

Use a private directory on a separate mounted disk supporting hard links and writable by UID 1000. Place a random 32-byte binary key outside Git using `(umask 077; set -C; openssl rand 32 > "$HOME/vault-key")`. Ensure container user 1000 can read it. Keep an independent protected copy of the key and configuration. Losing the key loses access to backups.

After rebuilding the Pi images, schedule this example daily via crontab, adapting paths and IP. Monitor exit codes, available space and snapshot age. Retention and off-host replication are operator managed.

```
0 3 * * * VAULT_IP=192.168.0.51 BACKUP_PATH=/mnt/private BACKUP_KEY_FILE=$HOME/vault-key bash $HOME/memory-vault/scripts/daily.sh
```

With Node 24 run `BACKUP_KEY_FILE=$HOME/vault-key node scripts/backup.ts restore /mnt/private/FILE.enc recovery/vault.sqlite` into an empty local directory. Existing targets are refused. Sessions are cleared. Use an isolated instance with DATABASE_PATH pointing at the restored file. Check login, counts and sample entries before any cutover. Retain the old volume for rollback. Schema 005 snapshots include referenced originals and thumbnails from the adjacent media directory. Reserve temporary space for the full archive on the database volume. Restore into an empty directory only. Discard failed staging directories before retrying. Keep configuration and TLS keys separately protected. Never store the key alongside backups.

## 1.0.1 daily verification

The CLI reserves space for recovery, serializes daily runs with flock and restores each new encrypted file into a private temporary directory. It clears sessions in the restored copy and removes the drill directory. The owner sees a warning on reload if verification failed or is older than 36 hours. Check the scheduler log if no fresh marker appears. The local schedule keeps every snapshot until manual review. On a single SSD protect the separate key file and plan independent encrypted replication. Neither local snapshots nor the drill protect against loss of that drive.

The approved single-drive deployment uses a private snapshot directory, a separate 32-byte key file and a stable symlink to the current source for cron. Keep encrypted copies and an independent key copy on separate hardware. The timestamp marker confirms the isolated extraction and integrity check, not an off-host backup or a successful device login. Review disk consumption regularly.

Set BACKUP_MIRROR to a dedicated mounted private directory for a second encrypted copy of each new snapshot. The job fails if the mount is missing or byte comparison fails. Check the scheduler log separately. Verification on the primary drive does not prove replication. Never place the key on the mirror.
